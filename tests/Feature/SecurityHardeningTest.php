<?php

namespace Tests\Feature;

use App\Models\ChatChannel;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_storage_fallback_blocks_path_traversal(): void
    {
        // Attempt directory traversal targeting .env
        $response = $this->get('/storage/../../.env');
        $this->assertTrue(in_array($response->getStatusCode(), [403, 404]));

        // Attempt encoded directory traversal
        $response2 = $this->get('/storage/..%2F..%2F.env');
        $this->assertTrue(in_array($response2->getStatusCode(), [403, 404]));

        // Attempt traversal with null byte
        $response3 = $this->get('/storage/test%00.png');
        $this->assertTrue(in_array($response3->getStatusCode(), [403, 404]));
    }

    public function test_security_headers_are_attached_to_responses(): void
    {
        $response = $this->get('/login');

        $response->assertStatus(200);
        $response->assertHeader('X-Frame-Options', 'SAMEORIGIN');
        $response->assertHeader('X-Content-Type-Options', 'nosniff');
        $response->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    }

    public function test_shared_hosting_setup_is_blocked_in_production_by_default(): void
    {
        config(['app.allow_web_setup' => false]);

        $response = $this->get('/shared-hosting-setup?key='.config('app.key'));
        $response->assertStatus(404);
    }

    public function test_shared_hosting_setup_allowed_for_authenticated_admin(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $response = $this->actingAs($admin)->get('/shared-hosting-setup?action=php_info');
        $response->assertStatus(200);
        $response->assertJsonStructure(['php_version', 'loaded_extensions']);
    }

    public function test_chat_blocks_svg_with_embedded_scripts(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $channel = ChatChannel::create([
            'name' => 'General Chat',
            'slug' => 'general-sec-1',
            'type' => 'general',
            'created_by' => $admin->id,
        ]);
        $channel->members()->attach([$admin->id]);

        $maliciousSvg = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
        $file = UploadedFile::fake()->createWithContent('malicious.svg', $maliciousSvg);

        $response = $this->actingAs($admin)->postJson(route('chat.send-message', $channel->id), [
            'attachment' => $file,
        ]);

        $response->assertStatus(422);
        $response->assertJson([
            'error' => 'SVG file contains unsafe scripts or executable event attributes.',
        ]);
    }

    public function test_chat_blocks_svg_with_event_handlers(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $channel = ChatChannel::create([
            'name' => 'General Chat',
            'slug' => 'general-sec-2',
            'type' => 'general',
            'created_by' => $admin->id,
        ]);
        $channel->members()->attach([$admin->id]);

        $maliciousSvg = '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><circle cx="50" cy="50" r="40"/></svg>';
        $file = UploadedFile::fake()->createWithContent('payload.svg', $maliciousSvg);

        $response = $this->actingAs($admin)->postJson(route('chat.send-message', $channel->id), [
            'attachment' => $file,
        ]);

        $response->assertStatus(422);
    }

    public function test_chat_permits_clean_safe_svg(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create(['role' => 'admin']);
        $channel = ChatChannel::create([
            'name' => 'General Chat',
            'slug' => 'general-sec-3',
            'type' => 'general',
            'created_by' => $admin->id,
        ]);
        $channel->members()->attach([$admin->id]);

        $cleanSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="navy"/></svg>';
        $file = UploadedFile::fake()->createWithContent('clean_icon.svg', $cleanSvg);

        $response = $this->actingAs($admin)->postJson(route('chat.send-message', $channel->id), [
            'attachment' => $file,
        ]);

        $response->assertStatus(200);
        $response->assertJsonPath('success', true);
    }
}
