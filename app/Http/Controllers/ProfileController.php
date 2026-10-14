<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProfileUpdateRequest;
use App\Services\MediaStorageService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;

class ProfileController extends Controller
{
    /**
     * Display the user's profile form (redirects to dashboard).
     */
    public function edit(Request $request): RedirectResponse
    {
        return Redirect::route('dashboard')->with('open_profile', true);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        $user->fill([
            'name' => $validated['name'],
            'email' => $validated['email'],
        ]);

        if ($user->isDirty('email')) {
            $user->email_verified_at = null;
        }

        if ($request->hasFile('avatar')) {
            if ($user->avatar && str_starts_with($user->avatar, '/storage/')) {
                MediaStorageService::deletePublicFile(str_replace('/storage/', '', $user->avatar));
            }
            $path = MediaStorageService::storePublicFile($request->file('avatar'), 'avatars');
            $user->avatar = '/storage/'.ltrim($path, '/');
        } elseif ($request->boolean('remove_avatar')) {
            if ($user->avatar && str_starts_with($user->avatar, '/storage/')) {
                MediaStorageService::deletePublicFile(str_replace('/storage/', '', $user->avatar));
            }
            $user->avatar = null;
        }

        $user->save();

        return Redirect::back()->with('success', 'Profile updated successfully.');
    }

    /**
     * Directly upload a user profile avatar image via AJAX.
     */
    public function uploadAvatar(Request $request): JsonResponse
    {
        $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpeg,png,jpg,webp,gif', 'max:5120'],
        ]);

        $user = $request->user();

        if ($user->avatar && str_starts_with($user->avatar, '/storage/')) {
            MediaStorageService::deletePublicFile(str_replace('/storage/', '', $user->avatar));
        }

        $path = MediaStorageService::storePublicFile($request->file('avatar'), 'avatars');
        $avatarUrl = '/storage/'.ltrim($path, '/');

        $user->update(['avatar' => $avatarUrl]);

        return response()->json([
            'success' => true,
            'avatar' => $avatarUrl,
            'message' => 'Profile image updated successfully.',
        ]);
    }

    /**
     * Remove user profile avatar image via AJAX.
     */
    public function removeAvatar(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->avatar && str_starts_with($user->avatar, '/storage/')) {
            MediaStorageService::deletePublicFile(str_replace('/storage/', '', $user->avatar));
        }

        $user->update(['avatar' => null]);

        return response()->json([
            'success' => true,
            'message' => 'Profile image removed.',
        ]);
    }

    /**
     * Delete the user's account (Disabled).
     */
    public function destroy(Request $request): RedirectResponse
    {
        abort(403, 'Account deletion is disabled for this organization. Please contact your system administrator.');
    }
}
