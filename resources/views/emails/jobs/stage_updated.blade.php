<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $subjectLine }}</title>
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
        }
        .brand-sub {
            font-size: 13px;
            opacity: 0.9;
            margin-top: 4px;
        }
        .body-content {
            padding: 32px 28px;
        }
        .stage-pill {
            display: inline-block;
            background-color: {{ $stage->color ?? '#EA580C' }};
            color: #ffffff;
            font-size: 13px;
            font-weight: 800;
            padding: 6px 14px;
            border-radius: 20px;
            letter-spacing: 0.5px;
            margin-bottom: 16px;
            text-transform: uppercase;
        }
        .custom-message {
            background-color: #f8fafc;
            border-left: 4px solid {{ $stage->color ?? '#EA580C' }};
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
            <div class="brand-sub">Premium Signage, Fabrication & Print Solutions</div>
        </div>

        <div class="body-content">
            <div class="stage-pill">
                Status: {{ $stage->name }}
            </div>

            <p style="font-size: 16px; font-weight: 600; margin-top: 0;">
                Dear {{ $job->client_name ?? 'Valued Customer' }},
            </p>

            <div class="custom-message">{{ $customMessage }}</div>

            @if(isset($designProof) && $designProof)
            <!-- Design Proof Review Call to Action Card -->
            <div style="background-color: #0D1C42; border: 2px solid #22396F; border-radius: 14px; padding: 24px; margin: 24px 0; text-align: center;">
                <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #FCF1D0; margin-bottom: 6px;">
                    Design Proof Action Required
                </div>
                <div style="font-size: 18px; font-weight: 800; color: #ffffff; margin-bottom: 8px;">
                    {{ $designProof->title ?? 'Design Proof Ready for Review' }}
                </div>
                <p style="font-size: 13px; color: #cbd5e1; margin: 0 auto 18px auto; max-width: 480px; line-height: 1.5;">
                    Our design team has prepared the mockups for your signage order. Please inspect the high-resolution files, request any revisions, or approve the proof directly online:
                </p>
                <div>
                    <a href="{{ $designProof->public_url }}" target="_blank" rel="noopener noreferrer" style="background-color: #22396F; color: #FCF1D0; border: 1px solid #FCF1D0; padding: 12px 28px; border-radius: 10px; font-weight: 800; font-size: 14px; text-decoration: none; display: inline-block;">
                        Review &amp; Approve Design Online &rarr;
                    </a>
                </div>
                <div style="font-size: 11px; color: #94a3b8; margin-top: 14px; line-height: 1.5;">
                    No login required. You can approve or request revisions directly via the link.
                    <br><br>
                    Direct link: <a href="{{ $designProof->public_url }}" target="_blank" rel="noopener noreferrer" style="color: #FCF1D0; word-break: break-all;">{{ $designProof->public_url }}</a>
                </div>
            </div>
            @endif

            <!-- Job Ticket Details Card -->
            <div class="summary-card">
                <div style="font-size: 13px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 12px; letter-spacing: 0.5px;">
                    Order Reference Details
                </div>
                <div class="summary-row">
                    <span style="color: #64748b;">Job Ticket Number:</span>
                    <span style="font-weight: 700; color: #0f172a;">{{ $job->job_number }}</span>
                </div>
                <div class="summary-row">
                    <span style="color: #64748b;">Order Title:</span>
                    <span style="font-weight: 600;">{{ $job->title }}</span>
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
                <div class="summary-row">
                    <span style="color: #64748b;">Current Stage:</span>
                    <span style="font-weight: 700; color: {{ $stage->color ?? '#EA580C' }};">{{ $stage->name }}</span>
                </div>
                <div class="summary-row">
                    <span style="color: #64748b;">Confirmed & Authenticated By:</span>
                    <span style="font-weight: 600;">{{ $confirmedByName }}</span>
                </div>
            </div>

            <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
                Our production and operations team are actively working on your order. If you have questions or require any changes, please reply directly to this email or call our team.
            </p>
        </div>

        <div class="footer">
            <strong>HS Creations</strong> &bull; Signage &amp; Fabrication Specialists<br>
            Sydney, NSW Australia &bull; admin@hscreations.com.au
        </div>
    </div>
</body>
</html>
