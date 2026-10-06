<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Quote Notification - HS Creations</title>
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
            background-color: {{ $actionType === 'approved' ? '#059669' : '#d97706' }};
            padding: 28px;
            color: #ffffff;
        }
        .badge {
            display: inline-block;
            background: rgba(255, 255, 255, 0.2);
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
        .btn {
            display: block;
            text-align: center;
            background-color: #0f172a;
            color: #ffffff !important;
            padding: 14px 20px;
            border-radius: 8px;
            text-decoration: none;
            font-weight: 700;
            margin-top: 20px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="badge">{{ $actionType === 'approved' ? 'QUOTE APPROVED' : 'FEEDBACK / CHANGES REQUESTED' }}</div>
            <h2 style="margin: 8px 0 0 0; font-size: 20px;">
                {{ $actionType === 'approved' ? 'Customer Approved Quote Online' : 'Client Requested Revisions' }}
            </h2>
        </div>

        <div class="body-content">
            <p>
                <strong>{{ $clientName }}</strong> has {{ $actionType === 'approved' ? 'approved' : 'submitted feedback for' }} Quote <strong>#{{ $quote->quote_number }}</strong>.
            </p>

            <div class="card">
                <div class="row">
                    <span style="color: #64748b;">Job Ticket:</span>
                    <span><strong>{{ $job->job_number }}</strong> - {{ $job->title }}</span>
                </div>
                <div class="row">
                    <span style="color: #64748b;">Customer / Contact:</span>
                    <span>{{ $job->client_name }} ({{ $clientName }})</span>
                </div>
                <div class="row">
                    <span style="color: #64748b;">Quote Total:</span>
                    <span style="font-weight: 700; color: #059669;">${{ number_format($quote->grand_total, 2) }} AUD</span>
                </div>
                <div class="row">
                    <span style="color: #64748b;">Date & Time:</span>
                    <span>{{ now()->format('d M Y, h:i A') }}</span>
                </div>
            </div>

            @if($clientNotes)
            <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 12px 16px; border-radius: 4px; margin: 16px 0;">
                <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #b45309; margin-bottom: 4px;">
                    Customer Comments / Feedback:
                </div>
                <div style="font-size: 14px; color: #1e293b; white-space: pre-line;">
                    {{ $clientNotes }}
                </div>
            </div>
            @endif

            <a href="{{ $jobUrl }}" class="btn" target="_blank">
                Open Job Ticket &amp; Handle in Admin Panel &rarr;
            </a>
        </div>
    </div>
</body>
</html>
