<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Design Proof Notification - HS Creations</title>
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
        .notes-box {
            background-color: #fffbeb;
            border: 1px solid #fef3c7;
            padding: 14px;
            border-radius: 8px;
            font-size: 14px;
            margin: 16px 0;
            color: #92400e;
        }
        .btn {
            display: block;
            text-align: center;
            background-color: #010736;
            color: #FCF1D0 !important;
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
            <div class="badge">{{ $actionType === 'approved' ? 'DESIGN APPROVED' : 'DESIGN REVISION REQUESTED' }}</div>
            <h2 style="margin: 8px 0 0 0; font-size: 20px;">
                {{ $actionType === 'approved' ? 'Customer Approved Design Online' : 'Client Requested Design Changes' }}
            </h2>
        </div>

        <div class="body-content">
            <p>
                <strong>{{ $clientName }}</strong> has {{ $actionType === 'approved' ? 'officially approved' : 'requested changes for' }} Design Proof <strong>#{{ $proof->proof_number }}</strong>.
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
                    <span style="color: #64748b;">Proof Version:</span>
                    <span>#{{ $proof->proof_number }} (v{{ $proof->version }})</span>
                </div>
                <div class="row">
                    <span style="color: #64748b;">Design Title:</span>
                    <span>{{ $proof->title }}</span>
                </div>
                <div class="row">
                    <span style="color: #64748b;">Updated Workflow Stage:</span>
                    <span style="font-weight: 700; color: {{ $actionType === 'approved' ? '#059669' : '#d97706' }};">
                        {{ $actionType === 'approved' ? 'Design Approved' : 'Design Revision Required' }}
                    </span>
                </div>
            </div>

            @if($clientNotes)
            <div style="margin-top: 16px;">
                <strong>{{ $actionType === 'approved' ? 'Client Approval Comments:' : 'Client Revision Details:' }}</strong>
                <div class="notes-box">
                    &ldquo;{{ $clientNotes }}&rdquo;
                </div>
            </div>
            @endif

            <p style="font-size: 13px; color: #64748b;">
                {{ $actionType === 'approved' 
                    ? 'The job workflow stage has been automatically advanced to Design Approved. You may proceed to Invoicing / Production.' 
                    : 'The job workflow stage has been moved to Design Revision Required. Please review the customer feedback above and update mockups.' }}
            </p>

            <a href="{{ $jobUrl }}" class="btn">
                Open Job Ticket #{{ $job->job_number }} &rarr;
            </a>
        </div>
    </div>
</body>
</html>
