<?php

namespace Tests\Feature;

use App\Models\ChatChannel;
use App\Models\JobTicket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GroupChatCallTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_start_audio_call_in_channel_and_event_message_is_created(): void
    {
        $starter = User::factory()->create(['name' => 'John Starter', 'role' => 'staff', 'is_active' => true]);
        $teammate = User::factory()->create(['name' => 'Alice Member', 'role' => 'staff', 'is_active' => true]);

        $channel = ChatChannel::create([
            'name' => 'Signage Crew',
            'slug' => 'signage-crew',
            'type' => 'team',
            'created_by' => $starter->id,
        ]);
        $channel->members()->attach([$starter->id, $teammate->id]);

        $response = $this->actingAs($starter)->postJson(route('chat.call.start', $channel->id), [
            'call_type' => 'audio',
        ]);

        $response->assertOk()
            ->assertJson([
                'success' => true,
                'call_type' => 'audio',
                'user' => [
                    'id' => $starter->id,
                    'name' => 'John Starter',
                ],
            ]);

        $this->assertDatabaseHas('chat_channels', [
            'id' => $channel->id,
            'active_call_type' => 'audio',
            'active_call_user_id' => $starter->id,
        ]);

        $this->assertDatabaseHas('chat_messages', [
            'channel_id' => $channel->id,
            'attachment_type' => 'call',
            'message' => '📞 Started an audio call',
        ]);
    }

    public function test_user_can_start_video_call_in_job_channel(): void
    {
        $starter = User::factory()->create(['name' => 'Darcy Lead', 'role' => 'staff', 'is_active' => true]);
        $job = JobTicket::factory()->create(['job_number' => 'JOB-09999']);

        $channel = ChatChannel::create([
            'name' => 'JOB-09999 Discussion',
            'slug' => 'job-9999',
            'type' => 'job',
            'job_ticket_id' => $job->id,
            'created_by' => $starter->id,
        ]);
        $channel->members()->attach([$starter->id]);

        $response = $this->actingAs($starter)->postJson(route('chat.call.start', $channel->id), [
            'call_type' => 'video',
        ]);

        $response->assertOk()
            ->assertJson([
                'success' => true,
                'call_type' => 'video',
            ]);

        $this->assertNotNull($response->json('room'));
        $this->assertStringContainsString('HSCreations_Job_JOB-09999', $response->json('room'));
    }

    public function test_subsequent_user_joining_receives_same_call_room(): void
    {
        $caller = User::factory()->create(['role' => 'staff', 'is_active' => true]);
        $joiner = User::factory()->create(['role' => 'staff', 'is_active' => true]);

        $channel = ChatChannel::create([
            'name' => 'General Coordination',
            'slug' => 'general-coordination',
            'type' => 'general',
            'created_by' => $caller->id,
        ]);
        $channel->members()->attach([$caller->id, $joiner->id]);

        // First user starts call
        $firstResponse = $this->actingAs($caller)->postJson(route('chat.call.start', $channel->id), [
            'call_type' => 'video',
        ]);
        $roomName = $firstResponse->json('room');

        // Second user calls startCall -> joins existing room
        $secondResponse = $this->actingAs($joiner)->postJson(route('chat.call.start', $channel->id), [
            'call_type' => 'video',
        ]);

        $secondResponse->assertOk()
            ->assertJson([
                'success' => true,
                'room' => $roomName,
            ]);
    }

    public function test_user_can_end_call_and_duration_is_logged(): void
    {
        $caller = User::factory()->create(['role' => 'staff', 'is_active' => true]);

        $channel = ChatChannel::create([
            'name' => 'HQ Support',
            'slug' => 'hq-support',
            'type' => 'team',
            'active_call_room' => 'HSCreations_test_room_123',
            'active_call_type' => 'video',
            'active_call_user_id' => $caller->id,
            'active_call_started_at' => now()->subMinutes(5),
            'created_by' => $caller->id,
        ]);
        $channel->members()->attach([$caller->id]);

        $response = $this->actingAs($caller)->postJson(route('chat.call.end', $channel->id));

        $response->assertOk()->assertJson(['success' => true]);

        $channel->refresh();
        $this->assertNull($channel->active_call_room);
        $this->assertNull($channel->active_call_type);

        $this->assertDatabaseHas('chat_messages', [
            'channel_id' => $channel->id,
            'attachment_type' => 'call',
        ]);
    }

    public function test_unauthorized_user_cannot_start_call(): void
    {
        $owner = User::factory()->create(['role' => 'staff', 'is_active' => true]);
        $stranger = User::factory()->create(['role' => 'staff', 'is_active' => true]);

        $privateChannel = ChatChannel::create([
            'name' => 'Secret Strategy',
            'slug' => 'secret-strategy',
            'type' => 'team',
            'created_by' => $owner->id,
        ]);
        $privateChannel->members()->attach([$owner->id]);

        $response = $this->actingAs($stranger)->postJson(route('chat.call.start', $privateChannel->id));

        $response->assertStatus(403);
    }

    public function test_sync_endpoint_returns_active_call_metadata(): void
    {
        $user = User::factory()->create(['role' => 'staff', 'is_active' => true]);

        $channel = ChatChannel::create([
            'name' => 'Field Crew',
            'slug' => 'field-crew',
            'type' => 'team',
            'active_call_room' => 'HSCreations_Field_Room_789',
            'active_call_type' => 'audio',
            'active_call_user_id' => $user->id,
            'active_call_started_at' => now(),
            'created_by' => $user->id,
        ]);
        $channel->members()->attach([$user->id]);

        $response = $this->actingAs($user)->getJson(route('chat.sync', $channel->id));

        $response->assertOk()
            ->assertJson([
                'active_call' => [
                    'room' => 'HSCreations_Field_Room_789',
                    'type' => 'audio',
                    'user' => [
                        'id' => $user->id,
                        'name' => $user->name,
                    ],
                ],
            ]);
    }
}
