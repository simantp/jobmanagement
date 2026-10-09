<?php

namespace App\Mail;

use App\Models\JobDesignProof;
use App\Models\JobTicket;
use App\Models\WorkflowStage;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class JobStageUpdatedMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * Create a new message instance.
     */
    public function __construct(
        public JobTicket $job,
        public WorkflowStage $stage,
        public string $subjectLine,
        public string $customMessage,
        public string $confirmedByName,
        public ?JobDesignProof $designProof = null
    ) {}

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->subjectLine,
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        return new Content(
            view: 'emails.jobs.stage_updated',
            with: [
                'job' => $this->job,
                'stage' => $this->stage,
                'subjectLine' => $this->subjectLine,
                'customMessage' => $this->customMessage,
                'confirmedByName' => $this->confirmedByName,
                'designProof' => $this->designProof,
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
