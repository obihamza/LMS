<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Department;
use App\Models\User;
use App\Notifications\PortalNotice;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UserController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate(['search' => 'nullable|string|max:80', 'role' => 'nullable|in:student,instructor,admin', 'status' => 'nullable|in:active,pending,suspended,rejected,deleted']);

        $me = $request->user();
        $hidden = [...($me->permitted('admins') ? [] : ['admin']), ...($me->permitted('accounts') ? [] : ['student', 'instructor'])];

        return User::with('studentProfile.department:id,name,name_en', 'instructorProfile.department:id,name,name_en')
            ->whereNotIn('role', $hidden)->when($filters['role'] ?? null, fn ($q, $v) => $q->where('role', $v))
            ->where('is_deleted', ($filters['status'] ?? null) === 'deleted')->when(($filters['status'] ?? 'deleted') !== 'deleted', fn ($q) => $q->where('status', $filters['status']))
            ->when($filters['search'] ?? null, fn ($q, $s) => $q->where(fn ($q) => $q->where('name', 'like', "%$s%")->orWhere('email', 'like', "%$s%")->orWhereHas('studentProfile', fn ($q) => $q->where('student_number', 'like', "%$s%"))))
            ->latest('id')->paginate($this->pageSize($request, 20));
    }

    public function store(Request $request)
    {
        $data = $request->validate($this->rules($request) + ['password' => ['required', Password::min(8)->letters()->numbers()]]);
        $this->authorize('manage', new User(['role' => $data['role']]));
        $this->setHeadAccess($request, $data);
        $user = $this->create($data);
        AuditLog::record('user.created', $user, null, array_filter($user->only(['name', 'email', 'role', 'permissions'])));

        return $this->message('saved', ['user' => $user], 201);
    }

    /** The role is fixed after creation, because each role owns different academic records. */
    public function update(Request $request, User $user)
    {
        $this->authorize('manage', $user);
        $request->merge(['role' => $user->role]);
        $data = $request->validate($this->rules($request, $user) + ['password' => ['nullable', Password::min(8)->letters()->numbers()]]);
        // Nobody changes their own permissions, so one person with full access always remains.
        if (! $user->isAdmin() || $user->is($request->user())) {
            unset($data['permissions']);
        }
        $this->setHeadAccess($request, $data);
        $fields = ['name', 'email', 'phone', ...(! $user->isStudent() ? ['permissions'] : [])];
        $before = $user->only($fields);
        DB::transaction(function () use ($user, $data, $fields) {
            $user->update(collect($data)->only($fields)->all() + (filled($data['password'] ?? null) ? ['password' => $data['password']] : []));
            if ($user->isStudent()) {
                $user->studentProfile()->updateOrCreate([], collect($data)->only(['department_id', 'student_number', 'level'])->filter()->all());
            } elseif ($user->isInstructor()) {
                $user->instructorProfile()->updateOrCreate([], collect($data)->only(['department_id', 'rank'])->filter()->all());
            }
        });
        AuditLog::record('user.updated', $user, $before, $user->only($fields) + (filled($data['password'] ?? null) ? ['password' => 'reset'] : []));

        return $this->message('saved');
    }

    public function status(Request $request, User $user)
    {
        $this->authorize('manage', $user);
        abort_if($user->id === $request->user()->id, 422, __('portal.self_change'));
        abort_if($user->is_deleted, 422, __('portal.restore_first'));
        $status = $request->validate(['status' => 'required|in:active,suspended,rejected'])['status'];
        $before = $user->status;
        $user->update(['status' => $status]);
        AuditLog::record('user.status', $user, ['status' => $before], ['status' => $status]);
        if ($before === 'pending' && $status === 'active') {
            $user->notify(new PortalNotice(__('portal.notice.approved'), '', '/app'));
        }

        return $this->message('saved');
    }

    /** Marks the account as deleted. Its academic records stay, so past grades and messages remain complete. */
    public function destroy(Request $request, User $user)
    {
        $this->authorize('manage', $user);
        abort_if($user->id === $request->user()->id, 422, __('portal.self_change'));
        $current = fn ($q) => $q->whereHas('term', fn ($q) => $q->where('is_current', true));
        abort_if($user->isInstructor() && $user->taughtSections()->where($current)->exists(), 422, __('portal.still_teaching'));
        abort_if($user->isStudent() && $user->enrollments()->where('status', 'enrolled')->whereHas('section', $current)->exists(), 422, __('portal.still_enrolled'));
        $user->update(['is_deleted' => true]);
        AuditLog::record('user.deleted', $user, $user->only(['name', 'email', 'role']));

        return $this->message('account_removed');
    }

    public function restore(User $user)
    {
        $this->authorize('manage', $user);
        $user->update(['is_deleted' => false]);
        AuditLog::record('user.restored', $user, null, $user->only(['name', 'email', 'role']));

        return $this->message('account_restored');
    }

    /** CSV columns: name,email,role,department,number. Invalid or existing rows are skipped and reported. */
    public function import(Request $request)
    {
        $request->validate(['file' => 'required|file|max:2048|mimes:csv,txt']);
        $handle = fopen($request->file('file')->getRealPath(), 'r');
        $header = array_map(fn ($h) => strtolower(trim($h, " \t\n\r\0\x0B\xEF\xBB\xBF")), fgetcsv($handle) ?: []);
        abort_unless($header === ['name', 'email', 'role', 'department', 'number'], 422, __('portal.import_header'));
        $departments = Department::pluck('id', 'code');
        $created = [];
        $errors = [];
        for ($line = 2; ($cells = fgetcsv($handle)) !== false && $line <= 1001; $line++) {
            if (count($cells) !== 5) {
                $errors[] = ['line' => $line, 'message' => __('validation.size.array')];

                continue;
            }
            $row = array_combine($header, array_map('trim', $cells));
            $row += ['department_id' => $departments[$row['department']] ?? null, 'student_number' => $row['number'] ?: null];
            $validator = Validator::make($row, ['role' => 'required|in:student,instructor'] + $this->rules(new Request($row)));
            if ($validator->fails()) {
                $errors[] = ['line' => $line, 'message' => $validator->errors()->first()];

                continue;
            }
            $password = Str::password(12, symbols: false);
            $this->create(['password' => $password] + $validator->validated());
            $created[] = ['name' => $row['name'], 'email' => $row['email'], 'password' => $password];
        }
        fclose($handle);
        AuditLog::record('user.imported', null, null, ['created' => count($created), 'skipped' => count($errors)]);

        // Temporary passwords are returned once for hand-over and are never stored in plain text.
        return $this->message('saved', ['summary' => __('portal.import_done', ['created' => count($created), 'skipped' => count($errors)]), 'created' => $created, 'errors' => $errors]);
    }

    private function setHeadAccess(Request $request, array &$data): void
    {
        if ($data['role'] !== 'instructor') {
            return;
        }

        unset($data['permissions']);
        if ($request->has('department_head')) {
            abort_unless($request->user()->permitted('admins'), 403, __('portal.forbidden'));
            $request->validate(['department_head' => 'required|boolean']);
            $data['permissions'] = $request->boolean('department_head') ? [User::DEPARTMENT_HEAD] : null;
        }
    }

    private function create(array $data): User
    {
        return DB::transaction(function () use ($data) {
            $user = User::create(collect($data)->only(['name', 'email', 'password', 'role', 'phone', ...($data['role'] !== 'student' ? ['permissions'] : [])])->all());
            if ($user->isStudent()) {
                $user->studentProfile()->create(['department_id' => $data['department_id'], 'student_number' => $data['student_number'] ?? now()->year.sprintf('%05d', $user->id), 'level' => $data['level'] ?? 1]);
            } elseif ($user->isInstructor()) {
                $user->instructorProfile()->create(['department_id' => $data['department_id'], 'rank' => $data['rank'] ?? null]);
            }

            return $user;
        });
    }

    private function rules(Request $request, ?User $user = null): array
    {
        return [
            'name' => 'required|string|max:120', 'email' => ['required', 'email', 'max:190', Rule::unique('users')->ignore($user?->id)], 'phone' => 'nullable|string|max:30',
            'role' => 'required|in:student,instructor,admin',
            'permissions' => [Rule::requiredIf($request->input('role') === 'admin' && ! $user), 'array'], 'permissions.*' => ['distinct', Rule::in(User::PERMISSIONS)],
            'department_id' => [Rule::requiredIf($request->input('role') !== 'admin'), 'nullable', 'exists:departments,id'],
            'student_number' => ['nullable', 'string', 'max:20', Rule::unique('student_profiles')->ignore($user?->id, 'user_id')], 'level' => 'nullable|integer|between:1,6', 'rank' => 'nullable|string|max:60',
        ];
    }
}
