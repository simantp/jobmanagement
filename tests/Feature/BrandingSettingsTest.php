<?php

namespace Tests\Feature;

use App\Http\Controllers\SettingsController;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class BrandingSettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_cannot_update_company_theme(): void
    {
        $staff = User::factory()->create([
            'role' => 'staff',
            'is_active' => true,
        ]);

        $response = $this->actingAs($staff)->patch(route('settings.branding.update'), [
            'midnight' => '#0B0F19',
            'navy' => '#1F2937',
            'blue' => '#D97706',
            'cream' => '#FEF3C7',
        ]);

        $response->assertForbidden();
    }

    public function test_admin_can_update_company_theme(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        $newTheme = [
            'midnight' => '#0B0F19',
            'navy' => '#1F2937',
            'blue' => '#D97706',
            'cream' => '#FEF3C7',
        ];

        $response = $this->actingAs($admin)->patch(route('settings.branding.update'), $newTheme);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $cachedTheme = Cache::get('hs_company_theme');
        $this->assertEquals($newTheme, $cachedTheme);
    }

    public function test_branding_update_validates_hex_format(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        $response = $this->actingAs($admin)->patch(route('settings.branding.update'), [
            'midnight' => 'invalid-color',
            'navy' => '#123456',
            'blue' => '#abcdef',
            'cream' => '#ffffff',
        ]);

        $response->assertSessionHasErrors('midnight');
    }

    public function test_admin_can_reset_company_theme(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        // Pre-set custom theme
        Cache::forever('hs_company_theme', [
            'midnight' => '#000000',
            'navy' => '#111111',
            'blue' => '#222222',
            'cream' => '#333333',
        ]);

        $response = $this->actingAs($admin)->post(route('settings.branding.reset'));

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $cachedTheme = Cache::get('hs_company_theme');
        $this->assertEquals(SettingsController::DEFAULT_THEME, $cachedTheme);
    }
}
