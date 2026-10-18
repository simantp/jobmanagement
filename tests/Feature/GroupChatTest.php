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

    public function test_user_can_create_or_get_direct_1_to_1_chat_channel(): void
    {
        $user1 = User::factory()->create(['name' => 'Alice Tech', 'role' => 'staff', 'is_active' => true]);
        $user2 = User::factory()->create(['name' => 'Bob Manager', 'role' => 'staff', 'is_active' => true]);

        $response = $this->actingAs($user1)->postJson(route('chat.direct', $user2->id));

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('channel.type', 'direct')
            ->assertJsonPath('channel.name', 'Bob Manager');

        $this->assertDatabaseHas('chat_channels', [
            'type' => 'direct',
        ]);

        $channelId = $response->json('channel.id');
        $this->assertDatabaseHas('chat_channel_members', ['channel_id' => $channelId, 'user_id' => $user1->id]);
        $this->assertDatabaseHas('chat_channel_members', ['channel_id' => $channelId, 'user_id' => $user2->id]);

        // Calling again returns the same singleton direct channel
        $response2 = $this->actingAs($user2)->postJson(route('chat.direct', $user1->id));
        $response2->assertOk()->assertJsonPath('channel.id', $channelId);
    }

    public function test_user_can_send_voice_note_and_gps_location_pin(): void
    {
        Storage::fake('public');

        $user = User::factory()->create(['role' => 'staff', 'is_active' => true]);
        $channel = ChatChannel::create([
            'name' => 'Job #101 Coordination',
            'slug' => 'job-101-coord',
            'type' => 'job',
            'created_by' => $user->id,
        ]);
        $channel->members()->attach($user->id, ['last_read_at' => now()]);

        // 1. Send GPS Location Pin
        $locResponse = $this->actingAs($user)->postJson(route('chat.send-message', $channel->id), [
            'message' => '📍 Shared GPS Location Pin',
            'location_data' => [
                'lat' => -33.8688,
                'lng' => 151.2093,
                'label' => 'Sydney CBD Site',
                'address' => 'George St, Sydney NSW',
            ],
        ]);

        $locResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message.location_data.lat', -33.8688);

        $this->assertDatabaseHas('chat_messages', [
            'channel_id' => $channel->id,
            'attachment_type' => 'location',
        ]);

        // 2. Send Voice Note
        $audioFile = UploadedFile::fake()->create('voicenote.webm', 120);
        $voiceResponse = $this->actingAs($user)->postJson(route('chat.send-message', $channel->id), [
            'message' => '🎙️ Voice Note (14s)',
            'attachment' => $audioFile,
            'voice_duration' => 14,
        ]);

        $voiceResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message.attachment_type', 'audio')
            ->assertJsonPath('message.voice_duration', 14);

        $this->assertDatabaseHas('chat_messages', [
            'channel_id' => $channel->id,
            'attachment_type' => 'audio',
            'voice_duration' => 14,
        ]);
    }

    public function test_user_can_sync_channel_heartbeat_with_typing_and_statuses(): void
    {
        $user1 = User::factory()->create(['name' => 'User One', 'role' => 'staff', 'is_active' => true]);
        $user2 = User::factory()->create(['name' => 'User Two', 'role' => 'staff', 'is_active' => true]);

        $channel = ChatChannel::create([
            'name' => 'General',
            'slug' => 'general-sync',
            'type' => 'general',
            'created_by' => $user1->id,
        ]);
        $channel->members()->attach([$user1->id, $user2->id], ['last_read_at' => now()]);

        // User 2 sends a typing ping
        $this->actingAs($user2)->postJson(route('chat.typing', $channel->id))
            ->assertOk()
            ->assertJsonPath('success', true);

        // User 1 syncs channel
        $syncResponse = $this->actingAs($user1)->getJson(route('chat.sync', $channel->id));

        $syncResponse->assertOk()
            ->assertJsonStructure([
                'messages',
                'typing',
                'online_members',
                'message_statuses',
            ]);

        $typingNames = collect($syncResponse->json('typing'))->pluck('name')->all();
        $this->assertContains('User Two', $typingNames);
    }

    public function test_user_can_toggle_customer_portal_access_on_job_channel(): void
    {
        $user = User::factory()->create(['role' => 'admin', 'is_active' => true]);
        $channel = ChatChannel::create([
            'name' => 'JOB-0123 Coordination',
            'slug' => 'job-123',
            'type' => 'job',
            'is_customer_accessible' => false,
            'created_by' => $user->id,
        ]);
        $channel->members()->attach($user->id, ['last_read_at' => now()]);

        $response = $this->actingAs($user)->patchJson(route('chat.customer-access', $channel->id));

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('is_customer_accessible', true);

        $this->assertDatabaseHas('chat_channels', [
            'id' => $channel->id,
            'is_customer_accessible' => 1,
        ]);

        // Toggle back off
        $responseOff = $this->actingAs($user)->patchJson(route('chat.customer-access', $channel->id));
        $responseOff->assertOk()
            ->assertJsonPath('is_customer_accessible', false);
    }

    public function test_user_can_archive_and_unarchive_non_general_chat_channel(): void
    {
        $user = User::factory()->create(['role' => 'staff', 'is_active' => true]);
        $channel = ChatChannel::create([
            'name' => 'Field Crew Alpha',
            'slug' => 'team-alpha',
            'type' => 'team',
            'created_by' => $user->id,
        ]);
        $channel->members()->attach($user->id, ['last_read_at' => now(), 'is_archived' => false]);

        // Archive the channel
        $response = $this->actingAs($user)->postJson(route('chat.archive', $channel->id), [
            'archive' => true,
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('is_archived', true);

        $this->assertDatabaseHas('chat_channel_members', [
            'channel_id' => $channel->id,
            'user_id' => $user->id,
            'is_archived' => 1,
        ]);

        // Unarchive the channel
        $unarchiveResponse = $this->actingAs($user)->postJson(route('chat.archive', $channel->id), [
            'archive' => false,
        ]);

        $unarchiveResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('is_archived', false);

        $this->assertDatabaseHas('chat_channel_members', [
            'channel_id' => $channel->id,
            'user_id' => $user->id,
            'is_archived' => 0,
        ]);
    }

    public function test_main_general_announcements_channel_cannot_be_archived(): void
    {
        $user = User::factory()->create(['role' => 'staff', 'is_active' => true]);
        $generalChannel = ChatChannel::create([
            'name' => 'General Announcements',
            'slug' => 'general',
            'type' => 'general',
            'created_by' => $user->id,
        ]);
        $generalChannel->members()->attach($user->id, ['last_read_at' => now(), 'is_archived' => false]);

        $response = $this->actingAs($user)->postJson(route('chat.archive', $generalChannel->id), [
            'archive' => true,
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('error', 'The main announcements chat cannot be archived.');

        $this->assertDatabaseHas('chat_channel_members', [
            'channel_id' => $generalChannel->id,
            'user_id' => $user->id,
            'is_archived' => 0,
        ]);
    }

    public function test_archived_chat_channel_becomes_active_when_new_message_arrives(): void
    {
        $user1 = User::factory()->create(['name' => 'Technician One', 'role' => 'staff', 'is_active' => true]);
        $user2 = User::factory()->create(['name' => 'Technician Two', 'role' => 'staff', 'is_active' => true]);

        $channel = ChatChannel::create([
            'name' => 'Job #1024 Site Discussion',
            'slug' => 'job-1024',
            'type' => 'job',
            'created_by' => $user1->id,
        ]);

        $channel->members()->attach($user1->id, ['last_read_at' => now()->subMinutes(5), 'is_archived' => true, 'archived_at' => now()]);
        $channel->members()->attach($user2->id, ['last_read_at' => now()->subMinutes(5), 'is_archived' => false]);

        // Verify user1 currently has it archived in database
        $this->assertDatabaseHas('chat_channel_members', [
            'channel_id' => $channel->id,
            'user_id' => $user1->id,
            'is_archived' => 1,
        ]);

        // User2 sends a new message to the channel
        $sendResponse = $this->actingAs($user2)->postJson(route('chat.send-message', $channel->id), [
            'message' => 'Site measurements updated for client review.',
        ]);
        $sendResponse->assertOk();

        // The channel should now be automatically unarchived for User 1!
        $this->assertDatabaseHas('chat_channel_members', [
            'channel_id' => $channel->id,
            'user_id' => $user1->id,
            'is_archived' => 0,
        ]);

        // Fetching channels as user1 should also reflect is_archived = false
        $channelsResponse = $this->actingAs($user1)->getJson(route('chat.channels'));
        $channelsResponse->assertOk();

        $jobChan = collect($channelsResponse->json('channels'))->firstWhere('id', $channel->id);
        $this->assertNotNull($jobChan);
        $this->assertFalse($jobChan['is_archived']);
        $this->assertEquals(1, $jobChan['unread_count']);
    }

    public function test_message_seen_by_members_are_returned_with_profile_info(): void
    {
        $author = User::factory()->create(['name' => 'Alice Author', 'avatar' => '/storage/avatars/alice.png']);
        $viewer = User::factory()->create(['name' => 'Bob Viewer', 'avatar' => '/storage/avatars/bob.png']);

        $channel = ChatChannel::create([
            'name' => 'General',
            'slug' => 'general-seen-test',
            'type' => 'general',
            'created_by' => $author->id,
        ]);

        $channel->members()->attach($author->id, ['last_read_at' => now()]);
        $channel->members()->attach($viewer->id, ['last_read_at' => now()->subMinutes(10)]);

        // Author sends a message
        $sendResponse = $this->actingAs($author)->postJson(route('chat.send-message', $channel->id), [
            'message' => 'Important update for the whole team',
        ]);
        $sendResponse->assertOk();
        $msgId = $sendResponse->json('message.id');

        // Viewer hasn't read it yet, seen_by should be empty
        $fetch1 = $this->actingAs($viewer)->getJson(route('chat.messages', $channel->id));
        $fetch1->assertOk();

        // After viewer fetched messages, channel is marked as read for viewer
        // Now fetching as author should return viewer in seen_by list with avatar and name
        $fetch2 = $this->actingAs($author)->getJson(route('chat.messages', $channel->id));
        $fetch2->assertOk();

        $messages = $fetch2->json('messages');
        $targetMsg = collect($messages)->firstWhere('id', $msgId);
        $this->assertNotNull($targetMsg);
        $this->assertNotEmpty($targetMsg['seen_by']);

        $seenMember = collect($targetMsg['seen_by'])->firstWhere('id', $viewer->id);
        $this->assertNotNull($seenMember);
        $this->assertEquals('Bob Viewer', $seenMember['name']);
        $this->assertEquals('/storage/avatars/bob.png', $seenMember['avatar']);
    }

    public function test_user_can_tag_staff_member_with_mention(): void
    {
        $sender = User::factory()->create(['name' => 'John Boss']);
        $taggedStaff = User::factory()->create(['name' => 'Sara Tech']);

        $channel = ChatChannel::create([
            'name' => 'Project Alpha',
            'slug' => 'project-alpha-mention',
            'type' => 'team',
            'created_by' => $sender->id,
        ]);

        $channel->members()->attach($sender->id, ['last_read_at' => now()]);
        $channel->members()->attach($taggedStaff->id, ['last_read_at' => now()]);

        $response = $this->actingAs($sender)->postJson(route('chat.send-message', $channel->id), [
            'message' => 'Hey @Sara Tech please review the architectural drawings.',
            'mentions' => [$taggedStaff->id],
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('message.mentions', [$taggedStaff->id]);

        $this->assertDatabaseHas('chat_messages', [
            'channel_id' => $channel->id,
            'user_id' => $sender->id,
            'mentions' => json_encode([$taggedStaff->id]),
        ]);

        // Tagged staff should receive chat_mention notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $taggedStaff->id,
            'actor_id' => $sender->id,
            'type' => 'chat_mention',
        ]);
    }

    public function test_messages_and_sync_load_cleanly_when_author_is_soft_deleted(): void
    {
        $author = User::factory()->create(['name' => 'Departed Member', 'role' => 'staff']);
        $viewer = User::factory()->create(['name' => 'Active Staff', 'role' => 'staff']);

        $channel = ChatChannel::create([
            'name' => 'HSCreations General',
            'slug' => 'hscreations-general-trash-test',
            'type' => 'general',
            'created_by' => $author->id,
        ]);

        $channel->members()->attach([$author->id, $viewer->id], ['last_read_at' => now()]);

        $msg = ChatMessage::create([
            'channel_id' => $channel->id,
            'user_id' => $author->id,
            'message' => 'Legacy message from user who might be deactivated later',
        ]);

        // Soft delete author
        $author->delete();
        $this->assertSoftDeleted('users', ['id' => $author->id]);

        // Viewer fetches messages
        $messagesResponse = $this->actingAs($viewer)->getJson(route('chat.messages', $channel->id));
        $messagesResponse->assertOk()
            ->assertJsonPath('messages.0.id', $msg->id)
            ->assertJsonPath('messages.0.user.name', 'Departed Member');

        // Viewer syncs channel
        $syncResponse = $this->actingAs($viewer)->getJson(route('chat.sync', $channel->id).'?is_active_view=1');
        $syncResponse->assertOk();
    }
}
