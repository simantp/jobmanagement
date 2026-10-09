<?php

namespace App\Mail;

use App\Models\JobDesignProof;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class DesignProofStatusAdminMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * Create a new message instance.
     */
    public function __construct(
        public JobDesignProof $proof,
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
            subject: "[HS Creations] Design Proof #{$this->proof->proof_number} {$statusLabel} by {$this->clientName}",
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        return new Content(
            view: 'emails.design_proofs.admin_notification',
            with: [
                'proof' => $this->proof,
                'job' => $this->proof->jobTicket,
                'actionType' => $this->actionType,
                'clientName' => $this->clientName,
                'clientNotes' => $this->clientNotes,
                'jobUrl' => url("/jobs/{$this->proof->job_ticket_id}"),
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
