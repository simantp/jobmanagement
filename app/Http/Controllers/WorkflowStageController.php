<?php

namespace App\Http\Controllers;

use App\Models\WorkflowStage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class WorkflowStageController extends Controller
{
    /**
     * Display a listing of all workflow stages.
     */
    public function index(): Response
    {
        $stages = WorkflowStage::query()
            ->withCount('jobs')
            ->orderBy('sort_order', 'asc')
            ->get();

        return Inertia::render('Admin/Settings/Index', [
            'stages' => $stages,
            'company' => [
                'name' => 'HS Creations',
                'tagline' => 'Signage, Print & Visual Identity Specialists',
                'email' => 'operations@hscreations.com.au',
                'phone' => '+61 400 000 000',
                'address' => 'Sydney, NSW, Australia',
                'currency' => 'AUD ($)',
                'timezone' => 'Australia/Sydney',
            ],
        ]);
    }

    /**
     * Store a newly created workflow stage.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'color' => 'nullable|string|max:30',
            'description' => 'nullable|string|max:1000',
            'is_active' => 'boolean',
        ]);

        $maxOrder = WorkflowStage::max('sort_order') ?? 0;

        WorkflowStage::create([
            'name' => $validated['name'],
            'slug' => Str::slug($validated['name']),
            'color' => $validated['color'] ?: '#EA580C',
            'description' => $validated['description'] ?? null,
            'sort_order' => $maxOrder + 10,
            'is_active' => $request->boolean('is_active', true),
            'is_default' => false,
        ]);

        return redirect()->back()->with('success', "Workflow stage '{$validated['name']}' created successfully.");
    }

    /**
     * Update the specified workflow stage.
     */
    public function update(Request $request, WorkflowStage $stage): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'color' => 'nullable|string|max:30',
            'description' => 'nullable|string|max:1000',
            'is_active' => 'boolean',
            'sort_order' => 'nullable|integer',
        ]);

        $stage->update([
            'name' => $validated['name'],
            'color' => $validated['color'] ?: $stage->color,
            'description' => $validated['description'] ?? null,
            'is_active' => $request->boolean('is_active', $stage->is_active),
            'sort_order' => $validated['sort_order'] ?? $stage->sort_order,
        ]);

        return redirect()->back()->with('success', "Workflow stage '{$stage->name}' updated.");
    }

    /**
     * Reorder workflow stages.
     */
    public function reorder(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'stage_ids' => 'required|array',
            'stage_ids.*' => 'integer|exists:workflow_stages,id',
        ]);

        foreach ($validated['stage_ids'] as $index => $id) {
            WorkflowStage::where('id', $id)->update([
                'sort_order' => ($index + 1) * 10,
            ]);
        }

        return redirect()->back()->with('success', 'Workflow stages reordered successfully.');
    }

    /**
     * Remove the specified workflow stage.
     */
    public function destroy(WorkflowStage $stage): RedirectResponse
    {
        if ($stage->is_default) {
            return redirect()->back()->with('error', 'Cannot delete the default initial stage.');
        }

        $activeJobCount = $stage->jobs()->count();
        if ($activeJobCount > 0) {
            return redirect()->back()->with('error', "Cannot delete stage '{$stage->name}' because {$activeJobCount} job(s) are currently in this stage. Please move them to another stage first.");
        }

        $name = $stage->name;
        $stage->delete();

        return redirect()->back()->with('success', "Workflow stage '{$name}' removed.");
    }
}
