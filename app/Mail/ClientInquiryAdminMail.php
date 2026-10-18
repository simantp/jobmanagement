<?php

namespace App\Mail;

use App\Models\JobTicket;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ClientInquiryAdminMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * Create a new message instance.
     */
    public function __construct(
        public JobTicket $job,
        public string $clientName,
        public string $clientEmail,
        public ?string $clientPhone,
        public string $inquirySubject,
        public string $inquiryMessage
    ) {}

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "[Customer Question] Job #{$this->job->job_number} - {$this->clientName}",
            replyTo: [$this->clientEmail],
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        return new Content(
            view: 'emails.jobs.client_inquiry_admin',
            with: [
                'job' => $this->job,
                'clientName' => $this->clientName,
                'clientEmail' => $this->clientEmail,
                'clientPhone' => $this->clientPhone,
                'inquirySubject' => $this->inquirySubject,
                'inquiryMessage' => $this->inquiryMessage,
                'jobUrl' => url("/jobs/{$this->job->id}"),
            ],
        );
    }
}
