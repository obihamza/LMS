<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;

class PhotoController extends Controller
{
    public function show(Request $request, User $user)
    {
        abort_unless(Gate::forUser($request->user('sanctum'))->allows('viewPhoto', $user) && $user->photo_path && Storage::exists($user->photo_path), 404);

        return response()->file(Storage::path($user->photo_path), ['Cache-Control' => 'private, max-age=86400', 'X-Content-Type-Options' => 'nosniff']);
    }

    /** The browser sends a small square it has already cropped and cleared of location data. */
    public function store(Request $request, AuthController $session)
    {
        $request->validate(['photo' => 'required|file|max:1024|mimes:jpg,jpeg,png,webp|dimensions:ratio=1,min_width=96,max_width=1024']);
        $this->replace($request->user(), $request->file('photo')->store('photos'));

        return $session->me($request);
    }

    public function destroy(Request $request, AuthController $session)
    {
        $this->replace($request->user(), null);

        return $session->me($request);
    }

    private function replace(User $user, ?string $path): void
    {
        $old = $user->photo_path;
        $user->update(['photo_path' => $path]);
        if ($old) {
            Storage::delete($old);
        }
    }
}
