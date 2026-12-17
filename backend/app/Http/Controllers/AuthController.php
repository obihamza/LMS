<?php

namespace App\Http\Controllers;

use App\Models\AcademicTerm;
use App\Models\Department;
use App\Models\Payment;
use App\Models\User;
use App\Notifications\PortalNotice;
use App\Services\PaymentDesk;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string', 'remember' => 'boolean', 'role' => 'nullable|in:student,instructor,department_head,admin']);
        $user = User::where('email', $data['email'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => __('portal.bad_credentials')]);
        }
        $portal = $user->isDepartmentHead() ? User::DEPARTMENT_HEAD : $user->role;
        if (($data['role'] ?? $portal) !== $portal) {
            throw ValidationException::withMessages(['role' => __('portal.wrong_role')]);
        }
        if ($user->is_deleted) {
            return $this->message('account_deleted', [], 403);
        }
        if ($user->status !== 'active') {
            return $this->message($user->status, [], 403);
        }

        abort_unless($request->hasSession(), 419, __('portal.session_expired'));
        Auth::guard('web')->login($user, $data['remember'] ?? false);
        $request->session()->regenerate();

        return $this->me($request);
    }

    /** Administrators are never self-registered. Instructors wait for approval. */
    public function register(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:120', 'email' => 'required|email|max:190|unique:users',
            'password' => ['required', 'confirmed', Password::min(8)->letters()->numbers()],
            'role' => ['required', Rule::in(['student', 'instructor'])],
            'department_id' => ['required', 'exists:departments,id'],
        ]);
        abort_unless($request->hasSession(), 419, __('portal.session_expired'));
        $isStudent = $data['role'] === 'student';

        $user = DB::transaction(function () use ($data, $isStudent) {
            $user = User::create([...collect($data)->only(['name', 'email', 'password', 'role']), 'status' => $isStudent ? 'active' : 'pending']);
            $isStudent
                ? $user->studentProfile()->create(['department_id' => $data['department_id'], 'student_number' => now()->year.sprintf('%05d', $user->id)])
                : $user->instructorProfile()->create(['department_id' => $data['department_id']]);

            return $user;
        });

        if (! $isStudent) {
            Notification::send(User::active()->where('role', 'admin')->get()->filter(fn ($admin) => $admin->permitted('accounts')), new PortalNotice(__('portal.notice.new_instructor'), $user->name, '/app/approvals'));

            return $this->message('registered_instructor', ['user' => null], 201);
        }

        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        return $this->me($request);
    }

    /** Tells the interface who is signed in. A visitor gets null instead of an error. */
    public function session(Request $request)
    {
        $user = $request->user('sanctum');
        if (! $user?->isActive()) {
            return ['user' => null];
        }
        Auth::shouldUse('sanctum');

        return $this->me($request);
    }

    public function me(Request $request)
    {
        $user = Auth::user()->load('studentProfile.department.faculty', 'instructorProfile.department.faculty');

        return ['user' => [
            ...$user->only(['id', 'name', 'email', 'role', 'phone', 'photo']),
            'permissions' => $user->isAdmin() ? ($user->permissions ?? []) : ($user->isDepartmentHead() ? [User::DEPARTMENT_HEAD] : []),
            // Whether the fees page has anything to show this person.
            'payments' => app(PaymentDesk::class)->enabled() || ($user->isStudent() && Payment::where('student_id', $user->id)->exists()),
            'profile' => $user->studentProfile ?? $user->instructorProfile,
            'term' => AcademicTerm::current()?->only(['name', 'name_en', 'starts_on', 'ends_on']),
            'unread_notifications' => $user->unreadNotifications()->count(),
            'unread_messages' => DB::table('messages')->where('recipient_id', $user->id)->whereNull('read_at')->count(),
        ]];
    }

    public function logout(Request $request)
    {
        abort_unless($request->hasSession(), 419, __('portal.session_expired'));
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }

    /** Official fields such as the name, number and department are changed by the Computer Center. */
    public function updateProfile(Request $request)
    {
        $user = $request->user();
        $user->update($request->validate(['phone' => 'nullable|string|max:30']));
        if ($user->isInstructor()) {
            $user->instructorProfile()->update($request->validate([
                'office' => 'nullable|string|max:60', 'office_hours' => 'nullable|string|max:120', 'bio' => 'nullable|string|max:1500',
            ]));
        }

        return $this->me($request);
    }

    public function updatePassword(Request $request)
    {
        abort_unless($request->hasSession(), 419, __('portal.session_expired'));
        $data = $request->validate([
            'current_password' => 'required|string', 'password' => ['required', 'confirmed', Password::min(8)->letters()->numbers()],
        ]);
        if (! Hash::check($data['current_password'], $request->user()->password)) {
            throw ValidationException::withMessages(['current_password' => __('portal.wrong_password')]);
        }
        $request->user()->update(['password' => $data['password']]);
        $request->session()->regenerate();

        return $this->message('saved');
    }
}
