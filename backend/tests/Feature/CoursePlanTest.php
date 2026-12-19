<?php

namespace Tests\Feature;

use App\Models\Payment;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CoursePlanTest extends TestCase
{
    use RefreshDatabase;

    public function test_plan_uses_the_signed_in_students_department_history_and_prerequisites(): void
    {
        $student = $this->person('student');
        $first = $this->section();
        $next = $this->course(['prerequisite_id' => $first->course_id]);
        $this->section(course: $next);
        $other = $this->section();
        $this->enroll($student, $other);
        $this->course();
        $this->course(['status' => 'pending']);
        $this->actingAs($student)->getJson('/api/student/course-plan')->assertOk()
            ->assertJsonPath('department.id', $student->studentProfile->department_id)
            ->assertJsonCount(4, 'courses')
            ->assertJsonFragment(['id' => $next->id, 'state' => 'prerequisite'])
            ->assertJsonFragment(['section_id' => $other->id, 'state' => 'enrolled'])
            ->assertJsonFragment(['state' => 'not_offered']);

        $this->enroll($student, $first)->update(['status' => 'completed', 'final_score' => 80]);
        $this->getJson('/api/student/course-plan')->assertJsonFragment(['id' => $first->course_id, 'state' => 'passed'])
            ->assertJsonFragment(['id' => $next->id, 'state' => 'available']);
        $this->actingAs($this->person('student'))->getJson('/api/student/course-plan')
            ->assertJsonFragment(['id' => $next->id, 'state' => 'prerequisite']);
        $this->actingAs($this->person('instructor'))->getJson('/api/student/course-plan')->assertForbidden();
    }

    public function test_plan_accounts_for_seat_holds_other_sections_and_closed_registration(): void
    {
        $student = $this->person('student');
        $section = $this->section(data: ['capacity' => 1]);
        Payment::create(['section_id' => $section->id, 'student_id' => $student->id, 'amount' => 10,
            'currency' => 'usd', 'provider' => 'demo', 'status' => 'pending', 'expires_at' => now()->addMinute()]);
        $url = '/api/student/course-plan';
        $this->actingAs($student)->getJson($url)->assertJsonPath('courses.0.state', 'available');
        $this->actingAs($this->person('student'))->getJson($url)->assertJsonPath('courses.0.state', 'full');
        $this->section(data: ['number' => 2], course: $section->course);
        $this->getJson($url)->assertJsonPath('courses.0.state', 'available');
        $section->term->update(['enrollment_open' => false]);
        $this->getJson($url)->assertJsonPath('courses.0.state', 'closed');
    }
}
