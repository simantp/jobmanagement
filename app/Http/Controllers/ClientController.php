<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Models\JobTicket;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ClientController extends Controller
{
    /**
     * Search clients for autocompletion / dropdown selection.
     */
    public function search(Request $request): JsonResponse
    {
        $search = trim((string) $request->input('q', ''));

        $query = Client::query()->withoutTrashed()->where('is_active', true);

        if (! empty($search)) {
            $term = '%'.$search.'%';
            $query->where(function ($q) use ($term): void {
                $q->where('name', 'like', $term)
                    ->orWhere('company_name', 'like', $term)
                    ->orWhere('contact_person', 'like', $term)
                    ->orWhere('phone', 'like', $term)
                    ->orWhere('email', 'like', $term);
            });
        }

        $clients = $query->orderBy('name', 'asc')
            ->limit(20)
            ->get(['id', 'name', 'company_name', 'contact_person', 'email', 'phone', 'address']);

        return response()->json([
            'clients' => $clients,
        ]);
    }

    /**
     * Display a listing of clients.
     */
    public function index(Request $request): Response
    {
        $search = $request->input('search');
        $showArchived = filter_var($request->input('archived', false), FILTER_VALIDATE_BOOLEAN);

        $query = Client::query()
            ->withCount([
                'jobs as active_jobs' => function ($query): void {
                    $query->whereIn('status', ['pending', 'in_progress']);
                },
                'jobs as total_jobs',
                'jobs as completed_jobs' => function ($query): void {
                    $query->where('status', 'completed');
                },
            ]);

        if ($showArchived) {
            $query->onlyTrashed();
        } else {
            $query->withoutTrashed();
        }

        if (! empty($search)) {
            $term = '%'.$search.'%';
            $query->where(function ($q) use ($term): void {
                $q->where('name', 'like', $term)
                    ->orWhere('company_name', 'like', $term)
                    ->orWhere('contact_person', 'like', $term)
                    ->orWhere('email', 'like', $term)
                    ->orWhere('phone', 'like', $term)
                    ->orWhere('address', 'like', $term);
            });
        }

        $clients = $query->orderBy('name', 'asc')->paginate(12)->withQueryString();

        $counts = [
            'total' => Client::count(),
            'active' => Client::where('is_active', true)->count(),
            'archived' => Client::onlyTrashed()->count(),
        ];

        return Inertia::render('Clients/Index', [
            'clients' => $clients,
            'filters' => [
                'search' => $search,
                'archived' => $showArchived,
            ],
            'counts' => $counts,
        ]);
    }

    /**
     * Store a newly created client.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'company_name' => 'nullable|string|max:255',
            'contact_person' => 'nullable|string|max:255',
            'email' => 'nullable|email|max:255',
            'phone' => 'nullable|string|max:50',
            'address' => 'nullable|string|max:255',
            'notes' => 'nullable|string|max:2000',
        ]);

        $validated['company_name'] = $validated['company_name'] ?? $validated['name'];
        $validated['is_active'] = true;

        $client = Client::create($validated);

        return redirect()->back()->with('success', "Client '{$client->name}' created successfully.");
    }

    /**
     * Display a specific client and all work orders.
     */
    public function show(Client $client): Response
    {
        $client->loadCount([
            'jobs as total_jobs',
            'jobs as active_jobs' => function ($query): void {
                $query->whereIn('status', ['pending', 'in_progress']);
            },
            'jobs as completed_jobs' => function ($query): void {
                $query->where('status', 'completed');
            },
        ]);

        $jobs = $client->jobs()
            ->with(['currentStage', 'assignedUser', 'team'])
            ->latest()
            ->paginate(15);

        return Inertia::render('Clients/Show', [
            'client' => $client,
            'jobs' => $jobs,
        ]);
    }

    /**
     * Update an existing client.
     */
    public function update(Request $request, Client $client): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'company_name' => 'nullable|string|max:255',
            'contact_person' => 'nullable|string|max:255',
            'email' => 'nullable|email|max:255',
            'phone' => 'nullable|string|max:50',
            'address' => 'nullable|string|max:255',
            'notes' => 'nullable|string|max:2000',
            'is_active' => 'boolean',
        ]);

        $client->update($validated);

        // Also sync name across existing jobs if client name updated
        JobTicket::where('client_id', $client->id)->update([
            'client_name' => $client->name,
        ]);

        return redirect()->back()->with('success', "Client '{$client->name}' updated successfully.");
    }

    /**
     * Safely archive a client (Zero Data Loss).
     */
    public function destroy(Client $client): RedirectResponse
    {
        $name = $client->name;
        $client->delete();

        return redirect()->route('clients.index')->with('success', "Client '{$name}' has been safely archived. All job tickets and history are preserved.");
    }

    /**
     * Restore an archived client.
     */
    public function restore(Client $client): RedirectResponse
    {
        $client->restore();

        return redirect()->back()->with('success', "Client '{$client->name}' was unarchived and fully restored.");
    }
}
