<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class PortalSessionController extends Controller
{
    public function show(Request $request): array
    {
        $user = $request->user();

        return ['user' => $user?->isActive() && $user->isAdmin()
            ? $user->only(['id', 'name', 'email', 'role', 'permissions'])
            : null];
    }

    public function store(Request $request): array
    {
        $input = $request->validate(['email' => 'required|email|max:190', 'password' => 'required|string|max:255']);
        $user = User::where('email', $input['email'])->first();

        if (! $user || ! Hash::check($input['password'], $user->password) || ! $user->isActive() || ! $user->isAdmin()) {
            throw ValidationException::withMessages(['email' => __('portal.bad_credentials')]);
        }

        Auth::login($user);
        $request->session()->regenerate();

        return $this->show($request);
    }

    public function destroy(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }
}
