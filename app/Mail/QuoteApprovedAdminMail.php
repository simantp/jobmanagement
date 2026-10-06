<?php

namespace App\Mail;

use App\Models\JobQuote;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class QuoteApprovedAdminMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * Create a new message instance.
     */
    public function __construct(
        public JobQuote $quote,
        public string $actionType, // 'approved' or 'changes_requested'
        public string $clientName,
        public ?string $clientNotes = null
    ) {}

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        $statusLabel = $this->actionType === 'approved' ? 'APPROVED' : 'CHANGES REQUESTED';

        return new Envelope(
            subject: "[HS Creations] Quote #{$this->quote->quote_number} {$statusLabel} by {$this->clientName}",
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        return new Content(
            view: 'emails.quotes.admin_notification',
            with: [
                'quote' => $this->quote,
                'job' => $this->quote->jobTicket,
                'actionType' => $this->actionType,
                'clientName' => $this->clientName,
                'clientNotes' => $this->clientNotes,
                'jobUrl' => url("/jobs/{$this->quote->job_ticket_id}"),
            ],
        );
    }

    /**
     * Get the attachments for the message.
     *
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        return [];
    }
}
