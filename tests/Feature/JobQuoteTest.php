<?php

namespace Tests\Feature;

use App\Mail\QuoteApprovedAdminMail;
use App\Mail\QuoteSentMail;
use App\Models\JobNote;
use App\Models\JobQuote;
use App\Models\JobQuoteEmail;
use App\Models\JobStageEmail;
use App\Models\JobTicket;
use App\Models\User;
use App\Models\WorkflowStage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class JobQuoteTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $staff;

    protected JobTicket $job;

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

        $this->job = JobTicket::create([
            'title' => 'Shopfront Acrylic Lettering',
            'client_name' => 'Metro Retail Pty Ltd',
            'client_email' => 'metro@example.com',
            'client_phone' => '0412345678',
            'location' => '100 George St, Sydney',
            'priority' => 'high',
            'status' => 'pending',
            'created_by' => $this->admin->id,
        ]);

        // Ensure workflow stages exist
        WorkflowStage::firstOrCreate(
            ['slug' => 'quote-sent'],
            ['name' => 'Quote Sent', 'color' => '#0284C7', 'sort_order' => 40, 'is_active' => true]
        );
        WorkflowStage::firstOrCreate(
            ['slug' => 'quote-approved'],
            ['name' => 'Quote Approved', 'color' => '#059669', 'sort_order' => 50, 'is_active' => true]
        );
    }

    public function test_user_can_create_quote_associated_with_job_and_logs_history(): void
    {
        $response = $this->actingAs($this->admin)->post(route('jobs.quotes.store', $this->job), [
            'title' => 'Signage Fabrication Quotation',
            'valid_until' => now()->addDays(30)->toDateString(),
            'tax_rate' => 10,
            'discount_amount' => 50,
            'notes' => '50% deposit required.',
            'items' => [
                [
                    'description' => '3D Fabricated Acrylic Letters',
                    'quantity' => 1,
                    'unit' => 'set',
                    'unit_price' => 1000.00,
                ],
                [
                    'description' => 'On-site Installation & Cherry Picker',
                    'quantity' => 4,
                    'unit' => 'hrs',
                    'unit_price' => 125.00,
                ],
            ],
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        // Subtotal = 1000 + 500 = 1500
        // Discount = 50 -> Taxable = 1450
        // GST (10%) = 145
        // Grand Total = 1595
        $this->assertDatabaseHas('job_quotes', [
            'job_ticket_id' => $this->job->id,
            'subtotal' => 1500.00,
            'discount_amount' => 50.00,
            'tax_amount' => 145.00,
            'grand_total' => 1595.00,
            'status' => 'draft',
        ]);

        $this->assertDatabaseHas('job_quote_items', [
            'description' => '3D Fabricated Acrylic Letters',
            'total' => 1000.00,
        ]);

        // Verify action recorded in job history log
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $this->job->id,
            'user_id' => $this->admin->id,
        ]);

        $this->assertTrue(
            JobNote::where('job_ticket_id', $this->job->id)
                ->where('content', 'like', '%Quote #%created by%')
                ->exists()
        );
    }

    public function test_user_can_update_quote_items_and_recalculate_totals(): void
    {
        $this->staff->update(['permissions' => ['quotes.manage']]);

        $quote = JobQuote::create([
            'job_ticket_id' => $this->job->id,
            'title' => 'Initial Quote',
            'status' => 'draft',
            'created_by' => $this->admin->id,
        ]);

        $response = $this->actingAs($this->staff)->patch(route('jobs.quotes.update', [$this->job, $quote]), [
            'title' => 'Revised Quote',
            'tax_rate' => 10,
            'discount_amount' => 0,
            'items' => [
                [
                    'description' => 'LED Illuminated Lightbox',
                    'quantity' => 2,
                    'unit' => 'item',
                    'unit_price' => 600.00,
                ],
            ],
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('job_quotes', [
            'id' => $quote->id,
            'title' => 'Revised Quote',
            'subtotal' => 1200.00,
            'tax_amount' => 120.00,
            'grand_total' => 1320.00,
        ]);

        // Recorded in history log
        $this->assertTrue(
            JobNote::where('job_ticket_id', $this->job->id)
                ->where('content', 'like', '%updated by%')
                ->exists()
        );
    }

    public function test_user_can_send_quote_email_with_custom_content_and_logs_sent_email(): void
    {
        Mail::fake();

        $quote = JobQuote::create([
            'job_ticket_id' => $this->job->id,
            'title' => 'Initial Quote',
            'status' => 'draft',
            'created_by' => $this->admin->id,
        ]);

        $response = $this->actingAs($this->admin)->post(route('jobs.quotes.send-email', [$this->job, $quote]), [
            'recipient_email' => 'client@metroretail.com.au',
            'recipient_name' => 'Metro Purchasing',
            'subject' => 'Your Custom Signage Quotation from HS Creations',
            'message_body' => 'Here is your customized quotation. Please approve via the online link.',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        // Mail was sent
        Mail::assertSent(QuoteSentMail::class, function (QuoteSentMail $mail): bool {
            return $mail->hasTo('client@metroretail.com.au')
                && $mail->subjectLine === 'Your Custom Signage Quotation from HS Creations';
        });

        // Email log was recorded
        $this->assertDatabaseHas('job_quote_emails', [
            'job_quote_id' => $quote->id,
            'recipient_email' => 'client@metroretail.com.au',
            'subject' => 'Your Custom Signage Quotation from HS Creations',
            'status' => 'sent',
        ]);

        // Quote status updated to sent
        $quote->refresh();
        $this->assertEquals('sent', $quote->status);
        $this->assertNotNull($quote->sent_at);
        $this->assertEquals($this->admin->id, $quote->sent_by);

        // Workflow stage advanced to quote-sent
        $this->job->refresh();
        $quoteSentStage = WorkflowStage::where('slug', 'quote-sent')->first();
        $this->assertEquals($quoteSentStage->id, $this->job->current_stage_id);

        // Action recorded in job history log
        $this->assertTrue(
            JobNote::where('job_ticket_id', $this->job->id)
                ->where('content', 'like', '%sent via email to client@metroretail.com.au%')
                ->exists()
        );
    }

    public function test_customer_can_view_public_quote(): void
    {
        $quote = JobQuote::create([
            'job_ticket_id' => $this->job->id,
            'title' => 'Public Viewable Quote',
            'status' => 'sent',
            'created_by' => $this->admin->id,
        ]);

        $response = $this->get(route('quotes.public.show', $quote->public_token));
        $response->assertOk();
    }

    public function test_customer_can_approve_quote_online_advances_stage_and_notifies_admin(): void
    {
        Mail::fake();

        $quote = JobQuote::create([
            'job_ticket_id' => $this->job->id,
            'title' => 'Signage Quotation',
            'status' => 'sent',
            'grand_total' => 2450.00,
            'created_by' => $this->admin->id,
        ]);

        $response = $this->post(route('quotes.public.approve', $quote->public_token), [
            'name' => 'Sarah Connor',
            'email' => 'sarah@metroretail.com.au',
            'notes' => 'Please proceed immediately, PO #44891.',
            'accept_terms' => '1',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        // Quote status updated to approved
        $quote->refresh();
        $this->assertEquals('approved', $quote->status);
        $this->assertEquals('Sarah Connor', $quote->approved_by_name);
        $this->assertNotNull($quote->approved_at);

        // Workflow stage updated to quote-approved
        $this->job->refresh();
        $quoteApprovedStage = WorkflowStage::where('slug', 'quote-approved')->first();
        $this->assertEquals($quoteApprovedStage->id, $this->job->current_stage_id);

        // Admin email notification sent
        Mail::assertSent(QuoteApprovedAdminMail::class, function (QuoteApprovedAdminMail $mail) {
            return $mail->actionType === 'approved' && $mail->clientName === 'Sarah Connor';
        });

        // Recorded in job history log
        $this->assertTrue(
            JobNote::where('job_ticket_id', $this->job->id)
                ->where('content', 'like', '%was APPROVED online by customer: Sarah Connor%')
                ->exists()
        );
    }

    public function test_customer_can_request_changes_or_comment_and_notifies_admin(): void
    {
        Mail::fake();

        $quote = JobQuote::create([
            'job_ticket_id' => $this->job->id,
            'title' => 'Signage Quotation',
            'status' => 'sent',
            'created_by' => $this->admin->id,
        ]);

        $response = $this->post(route('quotes.public.changes', $quote->public_token), [
            'name' => 'Sarah Connor',
            'email' => 'sarah@metroretail.com.au',
            'feedback' => 'Can you quote with matte black vinyl instead of gloss?',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $quote->refresh();
        $this->assertEquals('changes_requested', $quote->status);
        $this->assertEquals('Can you quote with matte black vinyl instead of gloss?', $quote->client_notes);

        // Admin notification sent
        Mail::assertSent(QuoteApprovedAdminMail::class, function (QuoteApprovedAdminMail $mail) {
            return $mail->actionType === 'changes_requested';
        });

        // Recorded in job history log
        $this->assertTrue(
            JobNote::where('job_ticket_id', $this->job->id)
                ->where('content', 'like', '%requested changes / sent feedback on Quote%')
                ->exists()
        );
    }

    public function test_admin_can_manually_mark_quote_approved(): void
    {
        $quote = JobQuote::create([
            'job_ticket_id' => $this->job->id,
            'status' => 'draft',
            'created_by' => $this->admin->id,
        ]);

        $response = $this->actingAs($this->admin)->patch(route('jobs.quotes.admin-approve', [$this->job, $quote]), [
            'approved_by_name' => 'David Manager',
            'notes' => 'Client approved in meeting.',
        ]);

        $response->assertRedirect();
        $quote->refresh();
        $this->assertEquals('approved', $quote->status);
        $this->assertEquals('David Manager', $quote->approved_by_name);

        // Recorded in job history log
        $this->assertTrue(
            JobNote::where('job_ticket_id', $this->job->id)
                ->where('content', 'like', '%marked as APPROVED by%')
                ->exists()
        );
    }

    public function test_staff_without_quote_permission_cannot_create_quote_and_gets_403(): void
    {
        // Staff has no quotes.manage permission
        $this->assertFalse($this->staff->hasPermission('quotes.manage'));

        $response = $this->actingAs($this->staff)->post(route('jobs.quotes.store', $this->job), [
            'title' => 'Unauthorized Quote',
            'items' => [
                [
                    'description' => 'Sample Item',
                    'quantity' => 1,
                    'unit_price' => 100,
                ],
            ],
        ]);

        $response->assertForbidden();
        $this->assertDatabaseMissing('job_quotes', [
            'job_ticket_id' => $this->job->id,
            'title' => 'Unauthorized Quote',
        ]);
    }

    public function test_staff_without_quote_permission_cannot_send_quote_and_gets_403(): void
    {
        $quote = JobQuote::create([
            'job_ticket_id' => $this->job->id,
            'title' => 'Draft Quote',
            'status' => 'draft',
            'created_by' => $this->admin->id,
        ]);

        $this->assertFalse($this->staff->hasPermission('quotes.manage'));

        $response = $this->actingAs($this->staff)->post(route('jobs.quotes.send-email', [$this->job, $quote]), [
            'recipient_email' => 'client@example.com',
            'subject' => 'Quote',
        ]);

        $response->assertForbidden();
    }

    public function test_staff_without_approve_permission_cannot_admin_approve_and_gets_403(): void
    {
        $quote = JobQuote::create([
            'job_ticket_id' => $this->job->id,
            'status' => 'draft',
            'created_by' => $this->admin->id,
        ]);

        $this->assertFalse($this->staff->hasPermission('quotes.approve'));

        $response = $this->actingAs($this->staff)->patch(route('jobs.quotes.admin-approve', [$this->job, $quote]), [
            'approved_by_name' => 'Staff Member',
        ]);

        $response->assertForbidden();
    }

    public function test_staff_with_quote_permission_can_create_and_send_quote(): void
    {
        Mail::fake();

        $this->staff->update(['permissions' => ['quotes.manage']]);
        $this->assertTrue($this->staff->hasPermission('quotes.manage'));

        $createResponse = $this->actingAs($this->staff)->post(route('jobs.quotes.store', $this->job), [
            'title' => 'Permitted Quote',
            'items' => [
                [
                    'description' => 'Permitted Item',
                    'quantity' => 2,
                    'unit' => 'item',
                    'unit_price' => 150.00,
                ],
            ],
        ]);

        $createResponse->assertRedirect();
        $quote = JobQuote::where('title', 'Permitted Quote')->first();
        $this->assertNotNull($quote);

        $sendResponse = $this->actingAs($this->staff)->post(route('jobs.quotes.send-email', [$this->job, $quote]), [
            'recipient_email' => 'client@example.com',
            'subject' => 'Permitted Quote Send',
            'message_body' => 'Here is your quote for approval.',
        ]);

        $sendResponse->assertRedirect();
        $quote->refresh();
        $this->assertEquals('sent', $quote->status);
    }

    public function test_job_show_loads_both_stage_emails_and_quote_emails_properly(): void
    {
        // 1. Create a stage email (e.g. order confirmation)
        $stageEmail = JobStageEmail::create([
            'job_ticket_id' => $this->job->id,
            'workflow_stage_id' => $this->job->current_stage_id,
            'email_type' => 'order_confirmation',
            'sent_by' => $this->admin->id,
            'recipient_email' => 'client@metroretail.com.au',
            'recipient_name' => 'Metro Retail',
            'subject' => 'Your Job Order is Confirmed - '.$this->job->job_number,
            'body_content' => 'Your job order has been confirmed.',
            'sent_at' => now()->subHour(),
            'status' => 'sent',
        ]);

        // 2. Create a quote email
        $quote = JobQuote::create([
            'job_ticket_id' => $this->job->id,
            'title' => 'Quotation #1',
            'status' => 'sent',
            'created_by' => $this->admin->id,
        ]);

        $quoteEmail = JobQuoteEmail::create([
            'job_quote_id' => $quote->id,
            'sent_by' => $this->admin->id,
            'recipient_email' => 'client@metroretail.com.au',
            'recipient_name' => 'Metro Retail',
            'subject' => 'Quotation #'.$quote->quote_number,
            'body_content' => 'Here is your quote.',
            'sent_at' => now(),
            'status' => 'sent',
        ]);

        // 3. Load jobs.show
        $response = $this->actingAs($this->admin)->get(route('jobs.show', $this->job));

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Jobs/Show')
            ->has('job.stage_emails', 1)
            ->where('job.stage_emails.0.id', $stageEmail->id)
            ->has('job.quotes', 1)
            ->where('job.quotes.0.id', $quote->id)
            ->has('job.quotes.0.emails', 1)
            ->where('job.quotes.0.emails.0.id', $quoteEmail->id)
        );
    }
}
