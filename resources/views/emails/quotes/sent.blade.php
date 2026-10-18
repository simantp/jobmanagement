<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $subjectLine ?? 'Quotation from HS Creations' }}</title>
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
        .quote-badge {
            display: inline-block;
            background-color: #0D1C42;
            color: #FCF1D0;
            border: 1px solid #22396F;
            font-size: 12px;
            font-weight: 700;
            padding: 4px 10px;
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
            margin-bottom: 28px;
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
            padding-top: 12px;
            font-size: 18px;
            font-weight: 800;
            color: #0f172a;
        }
        .btn-cta {
            display: block;
            text-align: center;
            background-color: #22396F;
            color: #FCF1D0 !important;
            text-decoration: none;
            font-weight: 700;
            font-size: 16px;
            padding: 16px 24px;
            border-radius: 10px;
            margin: 24px 0 16px 0;
            box-shadow: 0 4px 10px rgba(13, 28, 66, 0.25);
        }
        .footer {
            background-color: #f1f5f9;
            padding: 20px 28px;
            text-align: center;
            font-size: 12px;
            color: #64748b;
            border-top: 1px solid #e2e8f0;
        }
        .direct-link {
            word-break: break-all;
            color: #EA580C;
            font-size: 13px;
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
            <div class="quote-badge">Official Quotation #{{ $quote->quote_number }}</div>

            <p style="font-size: 16px; font-weight: 600; margin-top: 0;">
                Dear {{ $job->client_name ?? 'Valued Customer' }},
            </p>

            <div class="custom-message">{{ $customMessage }}</div>

            <!-- Quote Summary Card -->
            <div class="summary-card">
                <div style="font-size: 13px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 12px; letter-spacing: 0.5px;">
                    Quote Overview
                </div>
                <div class="summary-row">
                    <span style="color: #64748b;">Job Reference:</span>
                    <span style="font-weight: 600;">{{ $job->job_number }} - {{ $job->title }}</span>
                </div>
                <div class="summary-row">
                    <span style="color: #64748b;">Quote Number:</span>
                    <span style="font-weight: 600;">{{ $quote->quote_number }}</span>
                </div>
                @if($quote->valid_until)
                <div class="summary-row">
                    <span style="color: #64748b;">Valid Until:</span>
                    <span>{{ $quote->valid_until->format('d M Y') }}</span>
                </div>
                @endif
                <div class="summary-row">
                    <span style="color: #64748b;">Subtotal (ex. GST):</span>
                    <span>${{ number_format($quote->subtotal, 2) }}</span>
                </div>
                <div class="summary-row">
                    <span style="color: #64748b;">GST ({{ (float)$quote->tax_rate }}%):</span>
                    <span>${{ number_format($quote->tax_amount, 2) }}</span>
                </div>
                <div class="summary-row">
                    <span>Grand Total:</span>
                    <span style="color: #B91C1C;">${{ number_format($quote->grand_total, 2) }} AUD</span>
                </div>
            </div>

            <a href="{{ $approvalUrl }}" class="btn-cta" target="_blank" rel="noopener noreferrer">
                Review & Approve Quote Online &rarr;
            </a>

            <p style="font-size: 13px; color: #64748b; text-align: center; margin-top: 16px;">
                You can review the full itemized breakdown, ask questions, or approve with one click.
            </p>

            <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8;">
                If the button above does not work, copy and paste this link into your browser:
                <br>
                <a href="{{ $approvalUrl }}" class="direct-link" target="_blank" rel="noopener noreferrer">{{ $approvalUrl }}</a>
            </div>
        </div>

        <div class="footer">
            <strong>HS Creations</strong> &bull; Signage &amp; Fabrication Specialists<br>
            Sydney, NSW Australia &bull; This email was automatically generated regarding your work order.
        </div>
    </div>
</body>
</html>
