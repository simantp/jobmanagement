<?php

namespace App\Http\Controllers;

use App\Services\TravelTimeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TravelTimeController extends Controller
{
    public function __construct(
        protected TravelTimeService $travelTimeService
    ) {}

    /**
     * Calculate walking and driving travel time from office HQ to destination.
     */
    public function estimate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'destination' => ['required', 'string', 'max:255'],
            'origin' => ['nullable', 'string', 'max:255'],
        ]);

        $result = $this->travelTimeService->calculate(
            $validated['destination'],
            $validated['origin'] ?? null
        );

        $status = $result['success'] ? 200 : 422;

        return response()->json($result, $status);
    }

    /**
     * Get the current office headquarter address.
     */
    public function officeAddress(): JsonResponse
    {
        return response()->json([
            'office_address' => TravelTimeService::getOfficeAddress(),
        ]);
    }
}
