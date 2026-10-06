<?php

namespace Tests\Feature;

use App\Models\PushSubscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PushNotificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_access_push_endpoints(): void
    {
        $response = $this->getJson(route('push.vapid-key'));
        $response->assertUnauthorized();

        $response = $this->postJson(route('push.subscribe'), []);
        $response->assertUnauthorized();
    }

    public function test_authenticated_user_can_retrieve_vapid_key(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->getJson(route('push.vapid-key'));
        $response->assertOk();
        $response->assertJsonStructure(['publicKey']);
    }

    public function test_authenticated_user_can_store_push_subscription(): void
    {
        $user = User::factory()->create();

        $payload = [
            'endpoint' => 'https://fcm.googleapis.com/fcm/send/fake-endpoint-token-12345',
            'keys' => [
                'p256dh' => 'BLbXnN0qGz...fake-p256dh-key',
                'auth' => 'fake-auth-secret-key',
            ],
            'contentEncoding' => 'aesgcm',
        ];

        $response = $this->actingAs($user)->postJson(route('push.subscribe'), $payload);
        $response->assertOk();
        $response->assertJson([
            'success' => true,
        ]);

        $this->assertDatabaseHas('push_subscriptions', [
            'user_id' => $user->id,
            'endpoint' => 'https://fcm.googleapis.com/fcm/send/fake-endpoint-token-12345',
        ]);
    }

    public function test_authenticated_user_can_unsubscribe(): void
    {
        $user = User::factory()->create();
        $endpoint = 'https://fcm.googleapis.com/fcm/send/fake-endpoint-to-delete';
        $hash = hash('sha256', $endpoint);

        PushSubscription::create([
            'user_id' => $user->id,
            'endpoint' => $endpoint,
            'endpoint_hash' => $hash,
            'public_key' => 'fake-pk',
            'auth_token' => 'fake-auth',
        ]);

        $response = $this->actingAs($user)->postJson(route('push.unsubscribe'), [
            'endpoint' => $endpoint,
        ]);

        $response->assertOk();
        $this->assertDatabaseMissing('push_subscriptions', [
            'endpoint_hash' => $hash,
        ]);
    }

    public function test_test_push_endpoint_returns_success(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->postJson(route('push.test'));
        $response->assertOk();
        $response->assertJson([
            'success' => true,
        ]);
    }
}
