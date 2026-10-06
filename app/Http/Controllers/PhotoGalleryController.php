<?php

namespace App\Http\Controllers;

use App\Models\JobAttachment;
use App\Models\JobTicket;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PhotoGalleryController extends Controller
{
    /**
     * Display the central job photo gallery.
     */
    public function index(Request $request): Response
    {
        $query = JobAttachment::query()
            ->where('file_type', 'photo')
            ->with([
                'jobTicket' => function ($q): void {
                    $q->withTrashed()->with(['currentStage', 'assignedUser']);
                },
                'user',
                'jobNote',
            ]);

        // Full search filter across photo #, captions, filename, job number, client, title, location, and uploader
        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function (Builder $q) use ($search): void {
                $q->where('photo_number', 'like', "%{$search}%")
                    ->orWhere('caption', 'like', "%{$search}%")
                    ->orWhere('file_name', 'like', "%{$search}%")
                    ->orWhereHas('jobTicket', function (Builder $jq) use ($search): void {
                        $jq->where('job_number', 'like', "%{$search}%")
                            ->orWhere('title', 'like', "%{$search}%")
                            ->orWhere('client_name', 'like', "%{$search}%")
                            ->orWhere('location', 'like', "%{$search}%");
                    })
                    ->orWhereHas('user', function (Builder $uq) use ($search): void {
                        $uq->where('name', 'like', "%{$search}%");
                    });
            });
        }

        // Job ID filter
        if ($request->filled('job_id')) {
            $query->where('job_ticket_id', $request->input('job_id'));
        }

        // User / Uploader filter
        if ($request->filled('user_id')) {
            $query->where('user_id', $request->input('user_id'));
        }

        // Date Range filter
        if ($request->filled('date_range') && $request->input('date_range') !== 'all') {
            match ($request->input('date_range')) {
                'today' => $query->whereDate('created_at', today()),
                'week' => $query->whereBetween('created_at', [now()->startOfWeek(), now()->endOfWeek()]),
                'month' => $query->whereBetween('created_at', [now()->startOfMonth(), now()->endOfMonth()]),
                'year' => $query->whereBetween('created_at', [now()->startOfYear(), now()->endOfYear()]),
                default => null,
            };
        }

        // Sort filter
        $sort = $request->input('sort', 'newest');
        match ($sort) {
            'oldest' => $query->oldest('id'),
            'photo_number_asc' => $query->orderBy('photo_number', 'asc'),
            'photo_number_desc' => $query->orderBy('photo_number', 'desc'),
            'job_number_asc' => $query->join('job_tickets', 'job_attachments.job_ticket_id', '=', 'job_tickets.id')
                ->orderBy('job_tickets.job_number', 'asc')
                ->select('job_attachments.*'),
            'job_number_desc' => $query->join('job_tickets', 'job_attachments.job_ticket_id', '=', 'job_tickets.id')
                ->orderBy('job_tickets.job_number', 'desc')
                ->select('job_attachments.*'),
            default => $query->latest('id'),
        };

        $photos = $query->paginate(24)->withQueryString();

        $totalPhotos = JobAttachment::where('file_type', 'photo')->count();
        $totalJobsWithPhotos = JobAttachment::where('file_type', 'photo')->distinct('job_ticket_id')->count('job_ticket_id');
        $recentToday = JobAttachment::where('file_type', 'photo')->whereDate('created_at', today())->count();

        $jobs = JobTicket::withTrashed()
            ->whereHas('attachments', fn ($q) => $q->where('file_type', 'photo'))
            ->select('id', 'job_number', 'title', 'client_name', 'status')
            ->orderBy('job_number')
            ->get();

        $uploaders = User::whereIn('id', JobAttachment::where('file_type', 'photo')->pluck('user_id')->unique())
            ->select('id', 'name', 'avatar', 'role')
            ->orderBy('name')
            ->get();

        return Inertia::render('Gallery/Index', [
            'photos' => $photos,
            'stats' => [
                'total_photos' => $totalPhotos,
                'total_jobs_with_photos' => $totalJobsWithPhotos,
                'recent_today' => $recentToday,
            ],
            'jobs' => $jobs,
            'uploaders' => $uploaders,
            'filters' => [
                'search' => $request->input('search', ''),
                'job_id' => $request->input('job_id', ''),
                'user_id' => $request->input('user_id', ''),
                'date_range' => $request->input('date_range', 'all'),
                'sort' => $sort,
            ],
        ]);
    }
}
