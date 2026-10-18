<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Customer Inquiry - HS Creations</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            background-color: #f8fafc;
            color: #1e293b;
            margin: 0;
            padding: 24px;
            line-height: 1.6;
        }
        .container {
            max-width: 600px;
            margin: 0 auto;
            background-color: #ffffff;
            border-radius: 16px;
            overflow: hidden;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
            border: 1px solid #e2e8f0;
        }
        .header {
            background-color: #010736;
            padding: 28px;
            color: #FCF1D0;
        }
        .badge {
            display: inline-block;
            background-color: #22396F;
            color: #FCF1D0;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 1px;
            padding: 4px 10px;
            border-radius: 4px;
            text-transform: uppercase;
        }
        .body-content {
            padding: 28px;
        }
        .card {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 16px;
            margin: 16px 0;
        }
        .row {
            display: flex;
            justify-content: space-between;
            padding: 6px 0;
            font-size: 14px;
            border-bottom: 1px solid #edf2f7;
        }
        .row:last-child {
            border-bottom: none;
        }
        .question-box {
            background-color: #0D1C42;
            color: #FCF1D0;
            border: 1px solid #22396F;
            padding: 18px;
            border-radius: 10px;
            font-size: 14px;
            margin: 18px 0;
            white-space: pre-wrap;
            line-height: 1.6;
        }
        .btn {
            display: block;
            text-align: center;
            background-color: #22396F;
            color: #FCF1D0 !important;
            padding: 14px 20px;
            border-radius: 8px;
            text-decoration: none;
            font-weight: 700;
            margin-top: 20px;
        }
        .footer {
            text-align: center;
            font-size: 12px;
            color: #64748b;
            padding: 16px 28px 24px;
            border-top: 1px solid #f1f5f9;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="badge">CUSTOMER QUESTION / INQUIRY</div>
            <h2 style="margin: 8px 0 0 0; font-size: 20px; color: #FCF1D0;">
                New Message Regarding Job #{{ $job->job_number }}
            </h2>
        </div>

        <div class="body-content">
            <p>
                A customer has submitted a question through the <strong>Live Customer Job Tracking Portal</strong>.
            </p>

            <div class="card">
                <div class="row">
                    <span style="color: #64748b;">Job Ticket:</span>
                    <span><strong>{{ $job->job_number }}</strong> - {{ $job->title }}</span>
                </div>
                <div class="row">
                    <span style="color: #64748b;">Current Stage:</span>
                    <span><strong>{{ $job->currentStage ? $job->currentStage->name : ucfirst($job->status) }}</strong></span>
                </div>
                <div class="row">
                    <span style="color: #64748b;">Customer Name:</span>
                    <span><strong>{{ $clientName }}</strong></span>
                </div>
                <div class="row">
                    <span style="color: #64748b;">Customer Email:</span>
                    <span><a href="mailto:{{ $clientEmail }}" style="color: #22396F; font-weight: 600;">{{ $clientEmail }}</a></span>
                </div>
                @if($clientPhone)
                <div class="row">
                    <span style="color: #64748b;">Customer Phone:</span>
                    <span><a href="tel:{{ $clientPhone }}" style="color: #22396F; font-weight: 600;">{{ $clientPhone }}</a></span>
                </div>
                @endif
                @if($inquirySubject)
                <div class="row">
                    <span style="color: #64748b;">Subject / Topic:</span>
                    <span>{{ $inquirySubject }}</span>
                </div>
                @endif
            </div>

            <div style="margin-top: 16px;">
                <strong style="color: #010736;">Customer's Question:</strong>
                <div class="question-box">
{{ $inquiryMessage }}
                </div>
            </div>

            <p style="font-size: 13px; color: #64748b;">
                You can reply directly to this email to respond to <strong>{{ $clientName }}</strong> at <code>{{ $clientEmail }}</code>, or open the job ticket in the system to log a note or update the order.
            </p>

            <a href="{{ $jobUrl }}" class="btn">
                Open Job Ticket #{{ $job->job_number }} &rarr;
            </a>
        </div>

        <div class="footer">
            HS Creations &bull; Internal Job Tracking System &bull; Sydney, NSW Australia
        </div>
    </div>
</body>
</html>
