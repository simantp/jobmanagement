<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Your Job Order is Confirmed - {{ $job->job_number }}</title>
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
            padding: 32px 28px;
            color: #FCF1D0;
            text-align: left;
        }
        .brand-title {
            font-size: 24px;
            font-weight: 800;
            letter-spacing: -0.5px;
            margin: 0;
            color: #FCF1D0;
        }
        .brand-sub {
            font-size: 13px;
            opacity: 0.9;
            margin-top: 4px;
            color: #FCF1D0;
        }
        .body-content {
            padding: 32px 28px;
        }
        .order-badge {
            display: inline-block;
            background-color: #0D1C42;
            color: #FCF1D0;
            border: 1px solid #22396F;
            font-size: 12px;
            font-weight: 700;
            padding: 4px 12px;
            border-radius: 6px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 16px;
        }
        .custom-message {
            background-color: #f8fafc;
            border-left: 4px solid #22396F;
            padding: 16px 20px;
            border-radius: 0 8px 8px 0;
            margin-bottom: 24px;
            font-size: 15px;
            white-space: pre-line;
            color: #334155;
        }
        .summary-card {
            background-color: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            padding: 20px;
            margin-bottom: 24px;
        }
        .summary-row {
            display: flex;
            justify-content: space-between;
            padding: 8px 0;
            border-bottom: 1px dashed #e2e8f0;
            font-size: 14px;
        }
        .summary-row:last-child {
            border-bottom: none;
        }
        .tracking-card {
            background-color: #f1f5f9;
            border: 1px solid #cbd5e1;
            border-radius: 12px;
            padding: 20px;
            margin-bottom: 24px;
            text-align: center;
        }
        .tracking-card-title {
            font-size: 14px;
            font-weight: 700;
            color: #010736;
            margin-bottom: 6px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .tracking-card-notice {
            font-size: 13px;
            color: #475569;
            line-height: 1.5;
            margin-bottom: 16px;
        }
        .btn-cta {
            display: block;
            text-align: center;
            background-color: #22396F;
            color: #FCF1D0 !important;
            text-decoration: none;
            font-weight: 700;
            font-size: 16px;
            padding: 15px 24px;
            border-radius: 10px;
            margin: 0 auto;
            max-width: 320px;
            box-shadow: 0 4px 10px rgba(13, 28, 66, 0.25);
        }
        .direct-link {
            word-break: break-all;
            color: #22396F;
            font-size: 12px;
        }
        .footer {
            background-color: #f1f5f9;
            padding: 20px 28px;
            text-align: center;
            font-size: 12px;
            color: #64748b;
            border-top: 1px solid #e2e8f0;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1 class="brand-title">HS Creations</h1>
            <div class="brand-sub">Premium Signage, Fabrication &amp; Print Solutions</div>
        </div>

        <div class="body-content">
            <div class="order-badge">Confirmed Work Order #{{ $job->job_number }}</div>

            <p style="font-size: 16px; font-weight: 600; margin-top: 0;">
                Dear {{ $job->client_name ?? 'Valued Customer' }},
            </p>

            <p style="font-size: 15px; color: #334155; margin-bottom: 20px;">
                We are pleased to inform you that your lead inquiry has been confirmed and scheduled as an active job order with our production team.
            </p>

            @if(!empty($customMessage))
            <div class="custom-message">{{ $customMessage }}</div>
            @endif

            <!-- Job Order Details Card -->
            <div class="summary-card">
                <div style="font-size: 13px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 12px; letter-spacing: 0.5px;">
                    Order Reference Details
                </div>
                <div class="summary-row">
                    <span style="color: #64748b;">Job Ticket Number:</span>
                    <span style="font-weight: 700; color: #010736;">{{ $job->job_number }}</span>
                </div>
                <div class="summary-row">
                    <span style="color: #64748b;">Project Title:</span>
                    <span style="font-weight: 600; color: #0f172a;">{{ $job->title }}</span>
                </div>
                @if($job->service_type)
                <div class="summary-row">
                    <span style="color: #64748b;">Service / Trade:</span>
                    <span>{{ $job->service_type }}</span>
                </div>
                @endif
                @if($job->location)
                <div class="summary-row">
                    <span style="color: #64748b;">Site Location:</span>
                    <span>{{ $job->location }}</span>
                </div>
                @endif
                @if($job->due_date)
                <div class="summary-row">
                    <span style="color: #64748b;">Target Completion:</span>
                    <span style="font-weight: 600;">{{ $job->due_date->format('d M Y') }}</span>
                </div>
                @endif
                <div class="summary-row">
                    <span style="color: #64748b;">Current Status:</span>
                    <span style="font-weight: 700; color: #22396F;">{{ ucfirst(str_replace('_', ' ', $job->status)) }}</span>
                </div>
            </div>

            <!-- Live Tracking Link Card -->
            <div class="tracking-card">
                <div class="tracking-card-title">Live Job Tracking &amp; Progress</div>
                <div class="tracking-card-notice">
                    You do not need to log in. You can use this link at any time to check the live status, current workflow stage, and progress of your order.
                    <br><br>
                    <strong>Please note:</strong> This tracking link will remain active throughout production and will automatically be deactivated once the job has been completed.
                </div>

                <a href="{{ $trackingUrl }}" class="btn-cta" target="_blank" rel="noopener noreferrer">
                    Track Live Job Status &rarr;
                </a>

                <div style="margin-top: 16px; font-size: 11px; color: #64748b;">
                    If the button above does not work, copy and paste this link into your browser:
                    <br>
                    <a href="{{ $trackingUrl }}" class="direct-link" target="_blank" rel="noopener noreferrer">{{ $trackingUrl }}</a>
                </div>
            </div>

            <p style="font-size: 13px; color: #64748b; line-height: 1.5; margin-bottom: 0;">
                If you have any questions or require modifications to your order, please reply directly to this email or contact our customer support team.
            </p>
        </div>

        <div class="footer">
            <strong>HS Creations</strong> &bull; Signage &amp; Fabrication Specialists<br>
            Sydney, NSW Australia &bull; This email was automatically sent regarding your confirmed order.
        </div>
    </div>
</body>
</html>
