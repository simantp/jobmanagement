<?php

namespace Tests\Feature;

use App\Models\ChatChannel;
use App\Models\ChatMessage;
use App\Models\JobTicket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class GroupChatTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_retrieve_chat_channels_and_general_channel_is_created(): void
    {
        $user = User::factory()->create([
            'role' => 'staff',
            'is_active' => true,
        ]);

        $response = $this->actingAs($user)->getJson(route('chat.channels'));

        $response->assertOk()
            ->assertJsonStructure([
                'channels' => [
                    '*' => ['id', 'name', 'slug', 'type', 'unread_count'],
                ],
                'total_unread',
            ]);

        $this->assertDatabaseHas('chat_channels', [
            'slug' => 'general',
            'type' => 'general',
        ]);

        $this->assertDatabaseHas('chat_channel_members', [
            'user_id' => $user->id,
        ]);
    }

    public function test_user_can_send_message_in_channel_and_members_receive_notification(): void
    {
        $sender = User::factory()->create(['name' => 'John Sender', 'role' => 'staff', 'is_active' => true]);
        $recipient = User::factory()->create(['name' => 'David Recipient', 'role' => 'staff', 'is_active' => true]);

        $channel = ChatChannel::create([
            'name' => 'General Announcements',
            'slug' => 'general',
            'type' => 'general',
            'created_by' => $sender->id,
        ]);

        $channel->members()->attach([$sender->id, $recipient->id], ['last_read_at' => now()]);

        $response = $this->actingAs($sender)->postJson(route('chat.send-message', $channel->id), [
            'message' => 'Hello everyone, site deployment is ready!',
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message.message', 'Hello everyone, site deployment is ready!');

        $this->assertDatabaseHas('chat_messages', [
            'channel_id' => $channel->id,
            'user_id' => $sender->id,
            'message' => 'Hello everyone, site deployment is ready!',
        ]);

        // Recipient received a chat_message notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $recipient->id,
            'actor_id' => $sender->id,
            'type' => 'chat_message',
        ]);

        // Sender does NOT receive notification for their own message
        $this->assertDatabaseMissing('app_notifications', [
            'user_id' => $sender->id,
            'type' => 'chat_message',
        ]);
    }

    public function test_user_can_fetch_messages_and_channel_is_marked_read(): void
    {
        $user = User::factory()->create(['role' => 'staff', 'is_active' => true]);
        $otherUser = User::factory()->create(['role' => 'staff', 'is_active' => true]);

        $channel = ChatChannel::create([
            'name' => 'General Announcements',
            'slug' => 'general',
            'type' => 'general',
        ]);

        $channel->members()->attach([$user->id, $otherUser->id], ['last_read_at' => now()->subDay()]);

        ChatMessage::create([
            'channel_id' => $channel->id,
            'user_id' => $otherUser->id,
            'message' => 'Important field dispatch notice',
        ]);

        $response = $this->actingAs($user)->getJson(route('chat.messages', $channel->id));

        $response->assertOk()
            ->assertJsonStructure([
                'channel' => ['id', 'name'],
                'messages' => [
                    '*' => ['id', 'message', 'user'],
                ],
            ]);

        // Verify user last_read_at was refreshed
        $memberPivot = $channel->members()->where('users.id', $user->id)->first()->pivot;
        $this->assertTrue(now()->diffInSeconds($memberPivot->last_read_at) < 5);
    }

    public function test_job_specific_chat_room_can_be_created_on_the_fly(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);
        $staff = User::factory()->create(['role' => 'staff', 'is_active' => true]);

        $job = JobTicket::create([
            'job_number' => 'JOB-909',
            'title' => 'Emergency Transformer Repair',
            'client_name' => 'Metro Power',
            'status' => 'in_progress',
            'priority' => 'urgent',
            'assigned_to' => $staff->id,
            'created_by' => $admin->id,
        ]);

        $response = $this->actingAs($staff)->postJson(route('chat.job-room', $job->id));

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('channel.name', 'Job #JOB-909')
            ->assertJsonPath('channel.type', 'job');

        $this->assertDatabaseHas('chat_channels', [
            'job_ticket_id' => $job->id,
            'type' => 'job',
        ]);

        // Both staff and admin should be members
        $channel = ChatChannel::where('job_ticket_id', $job->id)->first();
        $this->assertTrue($channel->members()->where('users.id', $staff->id)->exists());
        $this->assertTrue($channel->members()->where('users.id', $admin->id)->exists());
    }

    public function test_user_can_list_add_and_remove_members_in_channel(): void
    {
        $admin = User::factory()->create(['name' => 'Admin Boss', 'role' => 'admin', 'is_active' => true]);
        $member1 = User::factory()->create(['name' => 'Member One', 'role' => 'staff', 'is_active' => true]);
        $member2 = User::factory()->create(['name' => 'Member Two', 'role' => 'staff', 'is_active' => true]);

        $channel = ChatChannel::create([
            'name' => 'Special Projects',
            'slug' => 'special-projects',
            'type' => 'team',
            'created_by' => $admin->id,
        ]);

        $channel->members()->attach([$admin->id, $member1->id], ['last_read_at' => now()]);

        // 1. Fetch members
        $response = $this->actingAs($admin)->getJson(route('chat.members', $channel->id));
        $response->assertOk()
            ->assertJsonStructure([
                'members' => [['id', 'name', 'role']],
                'all_users',
                'can_manage',
            ])
            ->assertJsonCount(2, 'members')
            ->assertJsonCount(3, 'all_users');

        // 2. Add member2
        $addResponse = $this->actingAs($admin)->postJson(route('chat.add-member', $channel->id), [
            'user_id' => $member2->id,
        ]);
        $addResponse->assertOk()
            ->assertJsonPath('success', true);

        $this->assertTrue($channel->members()->where('users.id', $member2->id)->exists());

        // System message announced addition
        $this->assertDatabaseHas('chat_messages', [
            'channel_id' => $channel->id,
            'message' => '📢 Admin Boss added Member Two to the group.',
        ]);

        // 3. Remove member2
        $removeResponse = $this->actingAs($admin)->deleteJson(route('chat.remove-member', [$channel->id, $member2->id]));
        $removeResponse->assertOk()
            ->assertJsonPath('success', true);

        $this->assertFalse($channel->members()->where('users.id', $member2->id)->exists());
    }

    public function test_user_can_rename_chat_channel_tab(): void
    {
        $user = User::factory()->create(['name' => 'Alice Manager', 'role' => 'staff', 'is_active' => true]);

        $channel = ChatChannel::create([
            'name' => 'Original Room Name',
            'slug' => 'original-room-name',
            'type' => 'team',
            'created_by' => $user->id,
        ]);

        $channel->members()->attach([$user->id], ['last_read_at' => now()]);

        $response = $this->actingAs($user)->patchJson(route('chat.update-channel', $channel->id), [
            'name' => 'Renamed Workshop Hub',
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('channel.name', 'Renamed Workshop Hub');

        $this->assertDatabaseHas('chat_channels', [
            'id' => $channel->id,
            'name' => 'Renamed Workshop Hub',
        ]);

        // Announcement message is recorded in the channel
        $this->assertDatabaseHas('chat_messages', [
            'channel_id' => $channel->id,
            'message' => '📢 Alice Manager renamed this chat from "Original Room Name" to "Renamed Workshop Hub".',
        ]);
    }

    public function test_user_can_send_message_with_file_attachment(): void
    {
        Storage::fake('public');

        $user = User::factory()->create(['role' => 'staff', 'is_active' => true]);
        $channel = ChatChannel::create([
            'name' => 'Project Files',
            'slug' => 'project-files',
            'type' => 'team',
            'created_by' => $user->id,
        ]);

        $channel->members()->attach([$user->id], ['last_read_at' => now()]);

        $file = UploadedFile::fake()->create('signage_spec.pdf', 500, 'application/pdf');

        $response = $this->actingAs($user)->postJson(route('chat.send-message', $channel->id), [
            'message' => 'Here are the engineering specs.',
            'attachment' => $file,
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message.attachment_name', 'signage_spec.pdf')
            ->assertJsonPath('message.attachment_type', 'document');

        $this->assertDatabaseHas('chat_messages', [
            'channel_id' => $channel->id,
            'attachment_name' => 'signage_spec.pdf',
            'attachment_type' => 'document',
        ]);
    }

    public function test_user_can_edit_own_message(): void
    {
        $user = User::factory()->create(['role' => 'staff', 'is_active' => true]);
        $channel = ChatChannel::create([
            'name' => 'Editable Channel',
            'slug' => 'editable-channel',
            'type' => 'team',
            'created_by' => $user->id,
        ]);
        $channel->members()->attach([$user->id], ['last_read_at' => now()]);

        $message = ChatMessage::create([
            'channel_id' => $channel->id,
            'user_id' => $user->id,
            'message' => 'Typo in original message',
        ]);

        $response = $this->actingAs($user)->patchJson(route('chat.update-message', [$channel->id, $message->id]), [
            'message' => 'Corrected message content',
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message.message', 'Corrected message content');

        $this->assertDatabaseHas('chat_messages', [
            'id' => $message->id,
            'message' => 'Corrected message content',
        ]);
    }

    public function test_user_cannot_edit_another_users_message_unless_admin(): void
    {
        $author = User::factory()->create(['role' => 'staff', 'is_active' => true]);
        $otherStaff = User::factory()->create(['role' => 'staff', 'is_active' => true]);
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);

        $channel = ChatChannel::create([
            'name' => 'General Chat',
            'slug' => 'general-chat',
            'type' => 'general',
            'created_by' => $admin->id,
        ]);
        $channel->members()->attach([$author->id, $otherStaff->id, $admin->id], ['last_read_at' => now()]);

        $message = ChatMessage::create([
            'channel_id' => $channel->id,
            'user_id' => $author->id,
            'message' => 'Author original content',
        ]);

        // Other staff cannot edit author's message
        $response = $this->actingAs($otherStaff)->patchJson(route('chat.update-message', [$channel->id, $message->id]), [
            'message' => 'Attempted hijack',
        ]);
        $response->assertStatus(403);

        // Admin can edit or moderate message
        $adminResponse = $this->actingAs($admin)->patchJson(route('chat.update-message', [$channel->id, $message->id]), [
            'message' => 'Admin moderated content',
        ]);
        $adminResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message.message', 'Admin moderated content');
    }
}
