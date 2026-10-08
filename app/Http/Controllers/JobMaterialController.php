<?php

namespace App\Http\Controllers;

use App\Models\JobMaterial;
use App\Models\JobNote;
use App\Models\JobTicket;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class JobMaterialController extends Controller
{
    /**
     * Store a newly created material item for the specified job.
     */
    public function store(Request $request, JobTicket $job): RedirectResponse
    {
        abort_unless($request->user()->hasPermission('materials.manage'), 403, 'You do not have permission to manage materials.');

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'category' => 'nullable|string|max:100',
            'quantity' => 'required|numeric|min:0.01|max:999999.99',
            'unit' => 'required|string|max:50',
            'unit_cost' => 'nullable|numeric|min:0|max:999999.99',
            'supplier' => 'nullable|string|max:255',
            'status' => 'nullable|in:allocated,in_stock,ordered,used',
            'notes' => 'nullable|string|max:1000',
        ]);

        $unitCost = ! empty($validated['unit_cost']) ? (float) $validated['unit_cost'] : 0.00;
        $totalCost = round((float) $validated['quantity'] * $unitCost, 2);

        $material = JobMaterial::create([
            'job_ticket_id' => $job->id,
            'created_by' => $request->user()->id,
            'name' => $validated['name'],
            'category' => $validated['category'] ?? 'General',
            'quantity' => (float) $validated['quantity'],
            'unit' => $validated['unit'],
            'unit_cost' => $unitCost,
            'total_cost' => $totalCost,
            'supplier' => $validated['supplier'] ?? null,
            'status' => $validated['status'] ?? 'allocated',
            'notes' => $validated['notes'] ?? null,
        ]);

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $request->user()->id,
            'content' => "Material recorded: {$material->quantity} {$material->unit} of '{$material->name}' by {$request->user()->name}.",
            'type' => 'note',
        ]);

        return redirect()->back()->with('success', "Material '{$material->name}' added to job.");
    }

    /**
     * Update the specified material item.
     */
    public function update(Request $request, JobTicket $job, JobMaterial $material): RedirectResponse
    {
        abort_if($material->job_ticket_id !== $job->id, 404);
        abort_unless($request->user()->hasPermission('materials.manage'), 403, 'You do not have permission to manage materials.');

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'category' => 'nullable|string|max:100',
            'quantity' => 'required|numeric|min:0.01|max:999999.99',
            'unit' => 'required|string|max:50',
            'unit_cost' => 'nullable|numeric|min:0|max:999999.99',
            'supplier' => 'nullable|string|max:255',
            'status' => 'nullable|in:allocated,in_stock,ordered,used',
            'notes' => 'nullable|string|max:1000',
        ]);

        $unitCost = ! empty($validated['unit_cost']) ? (float) $validated['unit_cost'] : 0.00;
        $totalCost = round((float) $validated['quantity'] * $unitCost, 2);

        $material->update([
            'name' => $validated['name'],
            'category' => $validated['category'] ?? 'General',
            'quantity' => (float) $validated['quantity'],
            'unit' => $validated['unit'],
            'unit_cost' => $unitCost,
            'total_cost' => $totalCost,
            'supplier' => $validated['supplier'] ?? null,
            'status' => $validated['status'] ?? ($material->status ?? 'allocated'),
            'notes' => $validated['notes'] ?? null,
        ]);

        return redirect()->back()->with('success', "Material '{$material->name}' updated.");
    }

    /**
     * Remove the specified material item.
     */
    public function destroy(JobTicket $job, JobMaterial $material): RedirectResponse
    {
        abort_if($material->job_ticket_id !== $job->id, 404);
        abort_unless(request()->user()->isAdmin() || request()->user()->hasPermission('materials.manage'), 403, 'You do not have permission to delete materials.');

        $materialName = $material->name;
        $material->delete();

        return redirect()->back()->with('success', "Material '{$materialName}' removed from job.");
    }
}
