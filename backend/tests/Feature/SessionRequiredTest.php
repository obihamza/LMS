<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SessionRequiredTest extends TestCase
{
    use RefreshDatabase;

    public function test_sessionless_requests_do_not_sign_in_or_change_accounts(): void
    {
        $student = User::factory()->create();
        $this->postJson('/api/login', ['email' => $student->email, 'password' => 'password'])
            ->assertStatus(419);
        $this->assertGuest('web');

        $this->postJson('/api/register', [
            'name' => 'New student',
            'email' => 'new-student@example.test',
            'role' => 'student',
            'department_id' => $this->department()->id,
            'password' => 'new-password1',
            'password_confirmation' => 'new-password1',
        ])->assertStatus(419);
        $this->assertDatabaseMissing('users', ['email' => 'new-student@example.test']);

        $this->actingAs($student)->putJson('/api/password', [
            'current_password' => 'password',
            'password' => 'new-password1',
            'password_confirmation' => 'new-password1',
        ])->assertStatus(419);
        $this->assertTrue(Hash::check('password', $student->fresh()->password));
    }
}
