<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_department_heads_and_instructors_have_separate_sign_in_pages(): void
    {
        $head = $this->person('instructor');
        $head->update(['permissions' => [\App\Models\User::DEPARTMENT_HEAD]]);
        $teacher = $this->person('instructor');
        $signIn = fn ($user, $role) => $this->postJson('/api/login', [
            'email' => $user->email, 'password' => 'secret-pass-1', 'role' => $role,
        ], $this->headers);
        $signIn($teacher, 'department_head')->assertJsonValidationErrors('role');
        $signIn($head, 'instructor')->assertJsonValidationErrors('role');
        $this->assertGuest();
        $signIn($head, 'department_head')->assertOk()->assertJsonPath('user.role', 'instructor')
            ->assertJsonPath('user.permissions.0', 'department_head');
    }

    private array $headers = ['Origin' => 'http://localhost:5173', 'Accept-Language' => 'en'];

    public function test_active_user_signs_in_with_a_session(): void
    {
        $user = $this->person('student');
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'secret-pass-1'], $this->headers)->assertOk()->assertJsonPath('user.role', 'student')->assertJsonMissingPath('token');
        $this->assertAuthenticatedAs($user, 'web');
    }

    public function test_pending_and_suspended_accounts_cannot_sign_in(): void
    {
        foreach (['pending', 'suspended', 'rejected'] as $status) {
            $user = $this->person('instructor', $status);
            $this->postJson('/api/login', ['email' => $user->email, 'password' => 'secret-pass-1'], $this->headers)->assertForbidden();
        }
        $this->assertGuest('web');
    }

    public function test_instructor_registration_waits_for_approval_and_admin_cannot_register(): void
    {
        $this->person('admin');
        $form = ['name' => 'New', 'email' => 'new@example.test', 'password' => 'secret-pass-1', 'password_confirmation' => 'secret-pass-1', 'department_id' => $this->department()->id];
        $this->postJson('/api/register', $form + ['role' => 'admin'], $this->headers)->assertUnprocessable();
        $this->postJson('/api/register', $form + ['role' => 'instructor'], $this->headers)->assertCreated();
        $this->assertSame('pending', User::where('email', 'new@example.test')->value('status'));
        $this->assertGuest('web');
    }

    public function test_suspension_takes_effect_on_the_next_request(): void
    {
        $user = $this->person('student');
        $this->actingAs($user)->getJson('/api/me')->assertOk();
        $user->update(['status' => 'suspended']);
        $this->actingAs($user->fresh())->getJson('/api/me')->assertForbidden();
    }

    public function test_session_reports_the_user_or_null(): void
    {
        $this->getJson('/api/session')->assertOk()->assertJsonPath('user', null);
        $user = $this->person('student');
        $this->actingAs($user)->getJson('/api/session')->assertJsonPath('user.id', $user->id);
        $user->update(['status' => 'suspended']);
        $this->actingAs($user->fresh())->getJson('/api/session')->assertJsonPath('user', null);
    }

    public function test_account_type_must_match_at_sign_in(): void
    {
        $user = $this->person('student');
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'secret-pass-1', 'role' => 'instructor'], $this->headers)->assertUnprocessable()->assertJsonValidationErrors('role');
        $this->assertGuest('web');
    }

    public function test_guessing_one_account_is_stopped_without_blocking_the_rest_of_the_campus(): void
    {
        [$target, $other] = [$this->person('student'), $this->person('student')];
        foreach (range(1, 8) as $i) {
            $this->postJson('/api/login', ['email' => $target->email, 'password' => 'wrong', 'role' => 'student'], $this->headers)->assertStatus(422);
        }
        $this->postJson('/api/login', ['email' => $target->email, 'password' => 'secret-pass-1', 'role' => 'student'], $this->headers)->assertStatus(429)->assertJsonPath('message', trans('portal.too_many', [], 'en'));
        $this->postJson('/api/login', ['email' => $other->email, 'password' => 'secret-pass-1', 'role' => 'student'], $this->headers)->assertOk();
    }

    public function test_guests_are_turned_away(): void
    {
        $this->getJson('/api/student/statistics')->assertUnauthorized();
        $this->getJson('/api/admin/users')->assertUnauthorized();
    }
}
