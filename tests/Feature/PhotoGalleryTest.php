<?php

namespace Tests\Feature;

use App\Models\JobAttachment;
use App\Models\JobTicket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PhotoGalleryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        Storage::fake('public');
    }

    public function test_guests_cannot_view_central_photo_gallery(): void
    {
        $response = $this->get(route('gallery.index'));
        $response->assertRedirect(route('login'));
    }

    public function test_authenticated_staff_and_admin_can_view_central_photo_gallery(): void
    {
        $staff = User::where('role', 'staff')->first();
        $admin = User::where('role', 'admin')->first();

        $staffResponse = $this->actingAs($staff)->get(route('gallery.index'));
        $staffResponse->assertStatus(200);
        $staffResponse->assertInertia(fn (Assert $page) => $page
            ->component('Gallery/Index')
            ->has('photos')
            ->has('stats')
            ->has('jobs')
        );

        $adminResponse = $this->actingAs($admin)->get(route('gallery.index'));
        $adminResponse->assertStatus(200);
        $adminResponse->assertInertia(fn (Assert $page) => $page
            ->component('Gallery/Index')
        );
    }

    public function test_uploaded_photos_automatically_receive_sequential_job_number_identification(): void
    {
        $admin = User::where('role', 'admin')->first();
        $job = JobTicket::create([
            'job_number' => 'JOB-1050',
            'title' => 'Signage Installation at Retail Plaza',
            'client_name' => 'Metro Retail Group',
            'priority' => 'high',
            'status' => 'in_progress',
            'created_by' => $admin->id,
            'estimated_hours' => 10,
            'actual_hours' => 0,
        ]);

        $photo1 = UploadedFile::fake()->create('front-elevation.jpg', 120, 'image/jpeg');
        $photo2 = UploadedFile::fake()->create('mounting-bracket.jpg', 120, 'image/jpeg');
        $photo3 = UploadedFile::fake()->create('power-junction.jpg', 120, 'image/jpeg');

        $response = $this->actingAs($admin)->post(route('jobs.upload-photo', $job->id), [
            'photos' => [$photo1, $photo2, $photo3],
            'caption' => 'Initial site survey photos',
        ]);

        $response->assertRedirect();

        $attachments = JobAttachment::where('job_ticket_id', $job->id)->orderBy('photo_index')->get();

        $this->assertCount(3, $attachments);

        // Verify sequential 1050.1, 1050.2, 1050.3
        $this->assertEquals(1, $attachments[0]->photo_index);
        $this->assertEquals('1050.1', $attachments[0]->photo_number);

        $this->assertEquals(2, $attachments[1]->photo_index);
        $this->assertEquals('1050.2', $attachments[1]->photo_number);

        $this->assertEquals(3, $attachments[2]->photo_index);
        $this->assertEquals('1050.3', $attachments[2]->photo_number);
    }

    public function test_additional_photos_continue_numbering_automatically(): void
    {
        $admin = User::where('role', 'admin')->first();
        $job = JobTicket::create([
            'job_number' => 'JOB-1050',
            'title' => 'Signage Installation',
            'client_name' => 'Metro Retail Group',
            'priority' => 'medium',
            'status' => 'in_progress',
            'created_by' => $admin->id,
            'estimated_hours' => 8,
            'actual_hours' => 0,
        ]);

        // Upload first batch of 2 photos (1050.1, 1050.2)
        $this->actingAs($admin)->post(route('jobs.upload-photo', $job->id), [
            'photos' => [
                UploadedFile::fake()->create('photo1.jpg', 100, 'image/jpeg'),
                UploadedFile::fake()->create('photo2.jpg', 100, 'image/jpeg'),
            ],
        ]);

        // Upload later batch of 2 photos via note endpoint (1050.3, 1050.4)
        $this->actingAs($admin)->post(route('jobs.add-note', $job->id), [
            'content' => 'Completed day 2 wiring and fixing.',
            'photos' => [
                UploadedFile::fake()->create('photo3.jpg', 100, 'image/jpeg'),
                UploadedFile::fake()->create('photo4.jpg', 100, 'image/jpeg'),
            ],
        ]);

        $attachments = JobAttachment::where('job_ticket_id', $job->id)->orderBy('photo_index')->get();

        $this->assertCount(4, $attachments);
        $this->assertEquals('1050.1', $attachments[0]->photo_number);
        $this->assertEquals('1050.2', $attachments[1]->photo_number);
        $this->assertEquals('1050.3', $attachments[2]->photo_number);
        $this->assertEquals('1050.4', $attachments[3]->photo_number);
    }

    public function test_gallery_search_by_photo_number(): void
    {
        $admin = User::where('role', 'admin')->first();
        $job = JobTicket::create([
            'job_number' => 'JOB-2020',
            'title' => 'LED Wall Assembly',
            'client_name' => 'Cyberdyne Media',
            'priority' => 'urgent',
            'status' => 'in_progress',
            'created_by' => $admin->id,
            'estimated_hours' => 12,
            'actual_hours' => 0,
        ]);

        $this->actingAs($admin)->post(route('jobs.upload-photo', $job->id), [
            'photos' => [
                UploadedFile::fake()->create('led-panel-a.jpg', 100, 'image/jpeg'),
                UploadedFile::fake()->create('led-panel-b.jpg', 100, 'image/jpeg'),
            ],
        ]);

        // Search specifically for "2020.2"
        $response = $this->actingAs($admin)->get(route('gallery.index', ['search' => '2020.2']));

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Gallery/Index')
            ->where('photos.data.0.photo_number', '2020.2')
            ->has('photos.data', 1)
        );
    }

    public function test_gallery_filter_by_job_id(): void
    {
        $admin = User::where('role', 'admin')->first();
        $job1 = JobTicket::create([
            'job_number' => 'JOB-3001',
            'title' => 'Job 1',
            'client_name' => 'Client One',
            'priority' => 'low',
            'status' => 'in_progress',
            'created_by' => $admin->id,
            'estimated_hours' => 5,
            'actual_hours' => 0,
        ]);

        $job2 = JobTicket::create([
            'job_number' => 'JOB-3002',
            'title' => 'Job 2',
            'client_name' => 'Client Two',
            'priority' => 'low',
            'status' => 'in_progress',
            'created_by' => $admin->id,
            'estimated_hours' => 5,
            'actual_hours' => 0,
        ]);

        $this->actingAs($admin)->post(route('jobs.upload-photo', $job1->id), [
            'photos' => [UploadedFile::fake()->create('job1-photo.jpg', 100, 'image/jpeg')],
        ]);

        $this->actingAs($admin)->post(route('jobs.upload-photo', $job2->id), [
            'photos' => [UploadedFile::fake()->create('job2-photo.jpg', 100, 'image/jpeg')],
        ]);

        // Filter by Job 1
        $response = $this->actingAs($admin)->get(route('gallery.index', ['job_id' => $job1->id]));

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Gallery/Index')
            ->has('photos.data', 1)
            ->where('photos.data.0.job_ticket_id', $job1->id)
        );
    }
}
