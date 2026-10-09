<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\TravelTimeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TravelTimeTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $staff;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->staff = User::factory()->create([
            'role' => 'staff',
            'is_active' => true,
        ]);
    }

    public function test_unauthenticated_user_cannot_access_travel_endpoints(): void
    {
        $this->getJson(route('travel-time.office-address'))
            ->assertUnauthorized();

        $this->postJson(route('travel-time.estimate'), ['destination' => 'Hurstville NSW'])
            ->assertUnauthorized();
    }

    public function test_authenticated_user_can_retrieve_office_address(): void
    {
        $response = $this->actingAs($this->staff)
            ->getJson(route('travel-time.office-address'));

        $response->assertOk()
            ->assertJsonStructure(['office_address']);

        $this->assertNotEmpty($response->json('office_address'));
    }

    public function test_travel_estimate_requires_destination(): void
    {
        $response = $this->actingAs($this->admin)
            ->postJson(route('travel-time.estimate'), []);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['destination']);
    }

    public function test_travel_estimate_returns_driving_and_walking_routes(): void
    {
        Http::fake([
            'https://nominatim.openstreetmap.org/search*' => Http::response([
                [
                    'lat' => '-33.9649',
                    'lon' => '151.0994',
                    'display_name' => 'Hurstville, Sydney, NSW, Australia',
                ],
            ], 200),
            'https://router.project-osrm.org/route/v1/driving/*' => Http::response([
                'code' => 'Ok',
                'routes' => [
                    [
                        'duration' => 600.0,
                        'distance' => 5000.0,
                        'legs' => [['summary' => 'Forest Rd']],
                    ],
                ],
            ], 200),
            'https://routing.openstreetmap.de/routed-foot/route/v1/foot/*' => Http::response([
                'code' => 'Ok',
                'routes' => [
                    [
                        'duration' => 3600.0,
                        'distance' => 4800.0,
                    ],
                ],
            ], 200),
        ]);

        $response = $this->actingAs($this->staff)
            ->postJson(route('travel-time.estimate'), [
                'destination' => 'Hurstville NSW 2220',
            ]);

        $response->assertOk()
            ->assertJson([
                'success' => true,
                'destination' => [
                    'address' => 'Hurstville NSW 2220',
                ],
            ])
            ->assertJsonStructure([
                'success',
                'office_address',
                'origin' => ['address', 'lat', 'lon', 'display_name'],
                'destination' => ['address', 'lat', 'lon', 'display_name'],
                'driving' => ['duration_seconds', 'duration_text', 'distance_meters', 'distance_km', 'distance_text', 'google_maps_url'],
                'walking' => ['duration_seconds', 'duration_text', 'distance_meters', 'distance_km', 'distance_text', 'google_maps_url'],
                'crow_flies_distance_km',
            ]);

        $this->assertEquals('10 mins', $response->json('driving.duration_text'));
        $this->assertEquals('5 km', $response->json('driving.distance_text'));
        $this->assertEquals('1 hr', $response->json('walking.duration_text'));
        $this->assertEquals('4.8 km', $response->json('walking.distance_text'));
    }

    public function test_travel_estimate_returns_422_when_address_cannot_be_geocoded(): void
    {
        Http::fake([
            'https://nominatim.openstreetmap.org/search*' => Http::response([], 200),
        ]);

        $response = $this->actingAs($this->admin)
            ->postJson(route('travel-time.estimate'), [
                'destination' => 'InvalidNonExistentNowhereLand12345',
            ]);

        $response->assertStatus(422)
            ->assertJson([
                'success' => false,
            ])
            ->assertJsonStructure([
                'success',
                'message',
                'office_address',
            ]);
    }

    public function test_service_format_duration_helper(): void
    {
        $this->assertEquals('< 1 min', TravelTimeService::formatDuration(30));
        $this->assertEquals('15 mins', TravelTimeService::formatDuration(900));
        $this->assertEquals('1 hr', TravelTimeService::formatDuration(3600));
        $this->assertEquals('1 hr 15 mins', TravelTimeService::formatDuration(4500));
        $this->assertEquals('2 hrs', TravelTimeService::formatDuration(7200));
    }
}
