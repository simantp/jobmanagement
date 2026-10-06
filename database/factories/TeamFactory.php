<?php

namespace Database\Factories;

use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Team>
 */
class TeamFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->words(3, true).' Crew',
            'type' => fake()->randomElement([Team::TYPE_TASK_SPECIFIC, Team::TYPE_JOB_SPECIFIC]),
            'specialty' => fake()->randomElement(Team::DEFAULT_SPECIALTIES),
            'description' => fake()->sentence(),
            'color' => fake()->randomElement(['#EA580C', '#B91C1C', '#0284C7', '#16A34A']),
            'is_active' => true,
        ];
    }
}
