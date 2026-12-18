<?php

namespace Tests\Feature;

use App\Models\AttendanceRecord;
use App\Models\Message;
use App\Models\Section;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InstructorDeskTest extends TestCase
{
    use RefreshDatabase;

    private function absence(Section $section, User $student, array $data = []): AttendanceRecord
    {
        $session = $section->classSessions()->create(['starts_at' => now()->subDays(3), 'ends_at' => now()->subDays(3)->addHour()]);

        return AttendanceRecord::create($data + ['class_session_id' => $session->id, 'student_id' => $student->id, 'status' => 'absent']);
    }

    private function handIn($assessment, User $student, array $data = []): Submission
    {
        return Submission::create($data + ['assessment_id' => $assessment->id, 'student_id' => $student->id, 'status' => 'submitted', 'submitted_at' => now(), 'body' => 'x']);
    }

    public function test_the_waiting_list_shows_each_person_once_longest_wait_first(): void
    {
        $section = $this->section();
        $teacher = $section->instructor;
        [$a, $b, $drafting] = [$this->person('student'), $this->person('student'), $this->person('student')];
        foreach ([$a, $b, $drafting] as $s) {
            $this->enroll($s, $section);
        }
        $work = $this->assessment($section);
        $this->handIn($work, $a, ['submitted_at' => now()->subHours(2)]);
        $this->handIn($work, $b, ['submitted_at' => now()->subHours(5)]);
        $this->handIn($work, $drafting, ['status' => 'draft', 'submitted_at' => null]);
        $this->absence($section, $a, ['excuse_text' => 'مرض', 'excuse_status' => 'pending']);
        foreach ([1, 2] as $i) {
            $message = Message::create(['sender_id' => $a->id, 'recipient_id' => $teacher->id, 'body' => "m$i"]);
            $message->forceFill(['created_at' => now()->subDay()])->save();
        }
        // Someone else's section stays out of it.
        $other = $this->section();
        $this->handIn($this->assessment($other), $this->person('student'));

        $this->actingAs($teacher)->getJson('/api/instructor/dashboard')->assertOk()
            ->assertJsonPath('waiting.counts', ['submission' => 2, 'excuse' => 1, 'message' => 1])->assertJsonCount(2, 'waiting.people')
            ->assertJsonPath('waiting.people.0.id', $a->id)->assertJsonCount(3, 'waiting.people.0.items')->assertJsonPath('waiting.people.0.items.0.count', 2)
            ->assertJsonPath('waiting.people.1.id', $b->id);
    }

    public function test_the_grading_queue_moves_forward_and_reports_unpublished_grades(): void
    {
        $section = $this->section();
        $work = $this->assessment($section);
        $other = $this->assessment($section, ['title' => 'ثان']);
        [$one, $two, $three] = array_map(fn ($h) => $this->handIn($work, $this->person('student'), ['submitted_at' => now()->subHours($h)]), [9, 6, 3]);
        $last = $this->handIn($other, $this->person('student'), ['submitted_at' => now()->subHours(20)]);
        $this->actingAs($section->instructor);
        $this->getJson("/api/instructor/submissions/$one->id")->assertJsonPath('next', $two->id)->assertJsonPath('left', 3);
        $this->getJson("/api/instructor/submissions/$two->id")->assertJsonPath('next', $three->id);
        $this->getJson("/api/instructor/submissions/$three->id")->assertJsonPath('next', $one->id)->assertJsonPath('next_is_other_work', false);
        $this->getJson("/api/instructor/submissions/$last->id")->assertJsonPath('next', $one->id)->assertJsonPath('next_is_other_work', true);

        $this->putJson("/api/instructor/submissions/$one->id/grade", ['score' => 70, 'feedback' => 'وسّع المثال', 'publish' => false])->assertOk();
        $this->getJson('/api/instructor/grading')->assertJsonCount(3, 'submissions')->assertJsonPath('unpublished.0.ready', 1);
        $this->getJson("/api/instructor/submissions/$two->id")->assertJsonPath('phrases', ['وسّع المثال']);
    }

    public function test_a_student_record_stays_inside_the_section(): void
    {
        $section = $this->section();
        $student = $this->person('student');
        $this->enroll($student, $section);
        $elsewhere = $this->section();
        $this->enroll($student, $elsewhere);
        $this->assessment($elsewhere, ['title' => 'سري']);
        $work = $this->assessment($section);
        $this->handIn($work, $student, ['status' => 'draft', 'submitted_at' => null, 'body' => 'مسودة خاصة']);
        $url = "/api/instructor/sections/$section->id/students";
        $response = $this->actingAs($section->instructor)->getJson("$url/$student->id")->assertOk()->assertJsonCount(1, 'assessments')->assertJsonPath('assessments.0.state', 'open')->assertJsonPath('assessments.0.submission_id', null);
        $this->assertStringNotContainsString('سري', $response->getContent());
        $this->getJson($url.'/'.$this->person('student')->id)->assertNotFound();
        $this->actingAs($elsewhere->instructor)->getJson("$url/$student->id")->assertForbidden();
        $this->actingAs($student)->getJson("$url/$student->id")->assertForbidden();
    }

    public function test_an_excuse_can_only_be_resolved_and_notified_once(): void
    {
        $section = $this->section();
        $student = $this->person('student');
        $this->enroll($student, $section);
        $record = $this->absence($section, $student, ['excuse_text' => 'Medical appointment', 'excuse_status' => 'pending']);
        $url = "/api/instructor/attendance/$record->id/excuse";
        $this->actingAs($section->instructor)->putJson($url, ['decision' => 'accepted'])->assertOk();
        $this->putJson($url, ['decision' => 'rejected'])->assertUnprocessable();
        $this->assertSame('excused', $record->fresh()->status);
        $this->assertSame(1, $student->notifications()->count());
    }

    public function test_a_notice_reaches_only_the_chosen_students(): void
    {
        $section = $this->section();
        [$a, $b, $c] = [$this->person('student'), $this->person('student'), $this->person('student')];
        foreach ([$a, $b, $c] as $s) {
            $this->enroll($s, $section);
        }
        $notice = ['title' => 'متابعة', 'body' => 'راجعني'];
        $url = "/api/instructor/sections/$section->id/notify";
        $this->actingAs($section->instructor)->postJson($url, $notice + ['student_ids' => [$a->id, $b->id]])->assertCreated();
        $this->assertSame([1, 1, 0], [$a->notifications()->count(), $b->notifications()->count(), $c->notifications()->count()]);
        $this->assertSame(0, $section->announcements()->count());
        $this->postJson($url, $notice + ['student_ids' => [$a->id, $this->person('student')->id]])->assertNotFound();
        $this->postJson($url, $notice + ['student_ids' => []])->assertUnprocessable();
        $this->assertSame(1, $a->notifications()->count());
    }

    public function test_class_sessions_cannot_overlap_but_may_start_when_another_ends(): void
    {
        $section = $this->section();
        $start = now()->addDays(2)->startOfHour();
        $section->classSessions()->create(['starts_at' => $start, 'ends_at' => $start->copy()->addHour()]);
        $url = "/api/instructor/sections/$section->id/sessions";
        $this->actingAs($section->instructor)->postJson($url, [
            'starts_at' => $start->copy()->addMinutes(30)->toIso8601String(),
            'ends_at' => $start->copy()->addHours(2)->toIso8601String(),
        ])->assertUnprocessable();
        $this->postJson($url, [
            'starts_at' => $start->copy()->addHour()->toIso8601String(),
            'ends_at' => $start->copy()->addHours(2)->toIso8601String(),
        ])->assertCreated();
        $this->assertSame(2, $section->classSessions()->count());
    }

    public function test_attendance_update_rejects_students_outside_the_section_without_partial_writes(): void
    {
        $section = $this->section();
        $student = $this->person('student');
        $this->enroll($student, $section);
        $outsider = $this->person('student');
        $session = $section->classSessions()->create(['starts_at' => now(), 'ends_at' => now()->addHour()]);
        $this->actingAs($section->instructor)->putJson("/api/instructor/sessions/$session->id", [
            'records' => [$student->id => 'present', $outsider->id => 'absent'],
        ])->assertNotFound();
        $this->assertSame(0, $session->records()->count());
    }
}
