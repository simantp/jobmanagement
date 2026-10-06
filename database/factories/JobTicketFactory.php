<?php

namespace Database\Factories;

use App\Models\JobTicket;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<JobTicket>
 */
class JobTicketFactory extends Factory
{
    protected $model = JobTicket::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'title' => fake()->sentence(4),
            'client_name' => fake()->company(),
            'contact_person' => fake()->name(),
            'client_phone' => fake()->phoneNumber(),
            'client_email' => fake()->safeEmail(),
            'service_type' => fake()->randomElement(['Custom Neon', 'Vehicle Wrap', 'Storefront Sign', 'Banner Printing']),
            'description' => fake()->paragraph(),
            'location' => fake()->address(),
            'priority' => fake()->randomElement(['low', 'medium', 'high', 'urgent']),
            'status' => 'pending',
            'created_by' => User::factory(),
            'due_date' => fake()->dateTimeBetween('+1 day', '+30 days'),
            'estimated_hours' => fake()->randomFloat(2, 2, 20),
            'actual_hours' => 0,
        ];
    }
}
