<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DepartmentHeadTest extends TestCase
{
    use RefreshDatabase;

    public function test_department_access_can_be_granted_and_revoked_only_by_authorized_admins(): void
    {
        $teacher = $this->person('instructor');
        $url = "/api/admin/users/$teacher->id";
        $form = ['name' => $teacher->name, 'email' => $teacher->email, 'department_id' => $this->department()->id, 'department_head' => true];
        $this->actingAs($teacher)->getJson('/api/instructor/department')->assertForbidden();
        $limited = $this->person('admin', 'active', ['accounts']);
        $this->actingAs($limited)->putJson($url, $form)->assertForbidden();
        $admin = $this->person('admin');
        $this->actingAs($admin)->putJson($url, $form)->assertOk();
        $this->actingAs($teacher->fresh())->getJson('/api/me')->assertJsonPath('user.permissions.0', 'department_head');
        $this->getJson('/api/instructor/department')->assertOk();
        $this->getJson('/api/admin/dashboard')->assertForbidden();
        $form['department_head'] = false;
        $this->actingAs($limited)->putJson($url, $form)->assertForbidden();
        $this->actingAs($admin)->putJson($url, $form)->assertOk();
        $this->actingAs($teacher->fresh())->getJson('/api/instructor/department')->assertForbidden();
    }

    public function test_reports_and_proposal_decisions_are_scoped_to_the_department(): void
    {
        $head = $this->person('instructor');
        $head->update(['permissions' => [User::DEPARTMENT_HEAD]]);
        $teacher = $this->person('instructor');
        $other = Department::create(['code' => 'EE', 'faculty_id' => $this->department()->faculty_id, 'name' => 'EE', 'name_en' => 'Electrical', 'degree_hours' => 130]);
        $foreign = $this->person('instructor');
        $foreign->instructorProfile->update(['department_id' => $other->id]);
        $outside = $this->course(['department_id' => $other->id, 'status' => 'pending', 'created_by' => $foreign->id]);
        $this->section($foreign, [], $outside);
        $own = $this->course(['status' => 'pending', 'created_by' => $head->id]);
        $proposal = $this->course(['status' => 'pending', 'created_by' => $teacher->id]);
        $section = $this->section($teacher);
        $this->enroll($this->person('student'), $section);
        $department = $this->actingAs($head)->getJson('/api/instructor/department')->assertOk()
            ->assertJsonCount(3, 'courses')->assertJsonCount(2, 'instructors')->assertJsonCount(1, 'sections')
            ->assertJsonPath('sections.0.enrollments_count', 1)->assertJsonMissing(['code' => $outside->code]);
        $this->assertEqualsCanonicalizing([$head->id, $teacher->id], collect($department->json('instructors'))->pluck('id')->all());
        $this->getJson("/api/instructor/sections/$section->id/gradebook")->assertForbidden();
        $decide = fn ($course, $data = ['status' => 'published']) => $this->putJson("/api/instructor/department/courses/$course->id/decision", $data);
        $decide($outside)->assertForbidden();
        $decide($own)->assertForbidden();
        $this->actingAs($teacher);
        $decide($proposal)->assertForbidden();
        $this->actingAs($head);
        $decide($proposal, ['status' => 'draft'])->assertUnprocessable();
        $decide($proposal)->assertOk();
        $decide($proposal)->assertUnprocessable();
        $this->assertEquals('published', $proposal->fresh()->status);
        $this->assertDatabaseHas('audit_logs', ['actor_id' => $head->id, 'action' => 'course.decided']);
        $revision = $this->course(['status' => 'pending', 'created_by' => $teacher->id]);
        $decide($revision, ['status' => 'draft', 'note' => 'Add prerequisites'])->assertOk();
        $this->assertEquals('draft', $revision->fresh()->status);
    }
}
