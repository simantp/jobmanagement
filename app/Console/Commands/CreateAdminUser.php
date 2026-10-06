<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;

#[Signature('make:admin {--name=System Administrator : The full name of the administrator} {--email=admin@hscreations.com.au : The email address for login} {--password=password : The login password} {--department=System Administration : The department name}')]
#[Description('Create or update a system administrator user account with full administrative privileges')]
class CreateAdminUser extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $name = (string) $this->option('name');
        $email = (string) $this->option('email');
        $password = (string) $this->option('password');
        $department = (string) $this->option('department');

        $user = User::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => Hash::make($password),
                'role' => 'admin',
                'department' => $department,
                'phone' => '+61 400 000 001',
                'is_active' => true,
                'email_verified_at' => now(),
            ]
        );

        $this->info('System Administrator account successfully created / updated.');
        $this->table(
            ['Field', 'Value'],
            [
                ['Name', $user->name],
                ['Email (Login)', $user->email],
                ['Password', $password],
                ['Role', $user->role],
                ['Department', $user->department],
                ['Status', $user->is_active ? 'Active' : 'Inactive'],
            ]
        );

        return self::SUCCESS;
    }
}
