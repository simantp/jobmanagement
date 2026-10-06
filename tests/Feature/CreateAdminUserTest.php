<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CreateAdminUserTest extends TestCase
{
    use RefreshDatabase;

    public function test_make_admin_command_creates_default_system_administrator(): void
    {
        $this->artisan('make:admin')
            ->expectsOutputToContain('System Administrator account successfully created / updated.')
            ->assertSuccessful();

        $this->assertDatabaseHas('users', [
            'email' => 'admin@hscreations.com.au',
            'name' => 'System Administrator',
            'role' => 'admin',
            'is_active' => true,
        ]);

        $user = User::where('email', 'admin@hscreations.com.au')->first();
        $this->assertNotNull($user);
        $this->assertTrue(Hash::check('password', $user->password));
        $this->assertTrue($user->isAdmin());
    }

    public function test_make_admin_command_with_custom_options(): void
    {
        $this->artisan('make:admin', [
            '--name' => 'Root SysAdmin',
            '--email' => 'sysadmin@hscreations.com.au',
            '--password' => 'SecurePass123!',
            '--department' => 'Infrastructure & Security',
        ])->assertSuccessful();

        $this->assertDatabaseHas('users', [
            'email' => 'sysadmin@hscreations.com.au',
            'name' => 'Root SysAdmin',
            'role' => 'admin',
            'department' => 'Infrastructure & Security',
        ]);

        $user = User::where('email', 'sysadmin@hscreations.com.au')->first();
        $this->assertTrue(Hash::check('SecurePass123!', $user->password));
    }

    public function test_system_administrator_can_authenticate(): void
    {
        $this->artisan('make:admin')->assertSuccessful();

        $response = $this->post('/login', [
            'email' => 'admin@hscreations.com.au',
            'password' => 'password',
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect('/dashboard');
    }
}
