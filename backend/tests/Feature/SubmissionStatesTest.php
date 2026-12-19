<?php

namespace Tests\Feature;

use App\Models\Assessment;
use App\Models\Section;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SubmissionStatesTest extends TestCase
{
    use RefreshDatabase;

    private User $student;

    private Section $section;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->student = $this->person('student');
        $this->section = $this->section();
        $this->enroll($this->student, $this->section);
    }

    private function send(Assessment $work, string $action, array $data)
    {
        return $this->actingAs($this->student)->post("/api/assessments/$work->id/$action", $data, ['Accept' => 'application/json']);
    }

    private function pdf(string $name = 'work.pdf'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, "%PDF-1.4\n%%EOF");
    }

    public function test_a_draft_is_kept_replaced_and_handed_in_as_one_row(): void
    {
        $work = $this->assessment($this->section);
        $this->send($work, 'draft', ['body' => 'بداية', 'file' => $this->pdf()])->assertOk()->assertJsonPath('draft.file_name', 'work.pdf');
        $first = Submission::first()->file_path;
        $this->send($work, 'draft', ['body' => 'أطول', 'file' => $this->pdf('v2.pdf')])->assertOk();
        Storage::assertMissing($first);
        $this->getJson("/api/assessments/$work->id")->assertJsonPath('draft.body', 'أطول')->assertJsonCount(0, 'attempts')->assertJsonPath('window.used', 0);
        $this->getJson('/api/student/tasks')->assertJsonPath('tasks.0.state', 'draft');

        // The stored file goes along without being uploaded again.
        $this->send($work, 'submit', ['body' => 'نهائي'])->assertCreated()->assertJsonPath('submission.file_name', 'v2.pdf');
        $this->assertSame(1, Submission::count());
        $this->send($work, 'draft', ['body' => 'متأخر'])->assertUnprocessable();
    }

    public function test_an_emptied_draft_disappears(): void
    {
        $work = $this->assessment($this->section);
        $this->send($work, 'draft', ['body' => '', 'file' => $this->pdf()])->assertOk();
        $this->send($work, 'draft', ['body' => '', 'remove_file' => '1'])->assertOk()->assertJsonPath('draft', null);
        $this->assertSame(0, Submission::count());
        $this->assertSame([], Storage::allFiles());
        $this->send($work, 'submit', ['body' => ''])->assertUnprocessable();
    }

    public function test_the_instructor_never_sees_a_draft(): void
    {
        $work = $this->assessment($this->section);
        $this->send($work, 'draft', ['body' => 'سري', 'file' => $this->pdf()]);
        $draft = Submission::first();
        $this->actingAs($this->section->instructor);
        $this->getJson("/api/instructor/submissions/$draft->id")->assertForbidden();
        $this->getJson("/api/submissions/$draft->id/file")->assertForbidden();
        $this->putJson("/api/instructor/submissions/$draft->id/grade", ['score' => 1, 'publish' => true])->assertForbidden();
        $this->getJson("/api/instructor/assessments/$work->id/submissions")->assertOk()->assertJsonPath('students.0.submission', null);
        $this->getJson('/api/instructor/grading')->assertJsonCount(0, 'submissions');
    }

    public function test_a_draft_does_not_count_as_handed_in(): void
    {
        $work = $this->assessment($this->section, ['allow_late' => true]);
        $this->send($work, 'draft', ['body' => 'x']);
        $this->travel(8)->days();
        $this->getJson('/api/student/tasks')->assertJsonPath('tasks.0.state', 'overdue');
        $this->assertSame('missing', collect($this->getJson('/api/student/dashboard')->json('courses.0.risk.reasons'))->firstWhere('code', 'missing')['code'] ?? null);
        $this->send($work, 'submit', ['body' => 'x'])->assertCreated()->assertJsonPath('submission.is_late', true);
    }

    public function test_returned_work_is_revised_without_losing_the_attempt(): void
    {
        $work = $this->assessment($this->section);
        $this->send($work, 'submit', ['body' => 'أولى'])->assertCreated();
        $first = Submission::first();
        $url = "/api/instructor/submissions/$first->id";
        $this->actingAs($this->section->instructor)->putJson("$url/return", ['feedback' => 'أضف مصدراً'])->assertUnprocessable();
        foreach ([now()->subDay(), now()->addDay()] as $tooEarly) {
            $this->putJson("$url/return", ['feedback' => 'أضف مصدراً', 'resubmit_by' => $tooEarly])->assertUnprocessable();
        }
        $this->putJson("$url/return", ['feedback' => 'أضف مصدراً', 'resubmit_by' => now()->addDays(10)])->assertOk();
        $this->assertSame(1, $this->student->unreadNotifications()->count());

        // The original deadline passes. The new one still holds.
        $this->travel(8)->days();
        $this->actingAs($this->student)->getJson("/api/assessments/$work->id")->assertJsonPath('attempts.0.status', 'returned')->assertJsonPath('attempts.0.feedback', 'أضف مصدراً')
            ->assertJsonPath('window.open', true)->assertJsonPath('window.used', 0);
        $this->getJson('/api/student/tasks')->assertJsonPath('tasks.0.state', 'returned');
        $this->send($work, 'submit', ['body' => 'ثانية'])->assertCreated()->assertJsonPath('submission.attempt', 2)->assertJsonPath('submission.is_late', false);
        $this->send($work, 'submit', ['body' => 'ثالثة'])->assertUnprocessable();

        $second = Submission::latest('id')->first();
        $this->actingAs($this->section->instructor)->putJson("$url/grade", ['score' => 50, 'publish' => true])->assertUnprocessable();
        $this->getJson("/api/instructor/submissions/$second->id")->assertJsonPath('previous.feedback', 'أضف مصدراً');
        $this->putJson("/api/instructor/submissions/$second->id/grade", ['score' => 90, 'publish' => true])->assertOk();
        $this->putJson("/api/instructor/submissions/$second->id/return", ['feedback' => 'مرة أخرى', 'resubmit_by' => now()->addDay()])->assertUnprocessable();
    }

    public function test_the_window_for_returned_work_closes(): void
    {
        $work = $this->assessment($this->section, ['due_at' => now()->addHours(2), 'allow_late' => true]);
        $this->send($work, 'submit', ['body' => 'أولى']);
        $id = Submission::first()->id;
        $this->actingAs($this->section->instructor)->putJson("/api/instructor/submissions/$id/return", ['feedback' => 'أضف مصدراً', 'resubmit_by' => now()->addDay()])->assertOk();
        $this->actingAs($this->person('instructor'))->putJson("/api/instructor/submissions/$id/return", ['feedback' => 'أضف مصدراً', 'resubmit_by' => now()->addDay()])->assertForbidden();
        $this->travel(2)->days();
        $this->actingAs($this->student)->getJson('/api/student/tasks')->assertJsonPath('tasks.0.state', 'overdue')->assertJsonPath('tasks.0.accepts_late', false);
        $this->send($work, 'submit', ['body' => 'ثانية'])->assertUnprocessable();
        // The instructor can still grade the version they have.
        $this->actingAs($this->section->instructor)->putJson("/api/instructor/submissions/$id/grade", ['score' => 40, 'publish' => true])->assertOk();
    }

    public function test_only_the_chosen_file_types_are_accepted(): void
    {
        $zipOnly = $this->assessment($this->section, ['file_types' => ['zip']]);
        $this->send($zipOnly, 'submit', ['file' => $this->pdf()])->assertUnprocessable()->assertJsonValidationErrors('file');
        $pdfOnly = $this->assessment($this->section, ['file_types' => ['pdf']]);
        $this->send($pdfOnly, 'submit', ['file' => $this->pdf('run.php')])->assertUnprocessable();
        $this->send($pdfOnly, 'submit', ['file' => $this->realFile('fake.pdf', '<?php echo 1;')])->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->send($pdfOnly, 'submit', ['file' => $this->pdf()])->assertCreated();
        $textOnly = $this->assessment($this->section, ['file_types' => []]);
        $this->send($textOnly, 'submit', ['body' => 'x', 'file' => $this->pdf()])->assertUnprocessable();
        $this->send($textOnly, 'submit', ['body' => 'x'])->assertCreated();
    }

    /** Unlike a fake, this one is judged by its contents and not by its name. */
    private function realFile(string $name, string $content): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'up');
        file_put_contents($path, $content);

        return new UploadedFile($path, $name, null, null, true);
    }

    public function test_the_instructor_sets_the_file_types(): void
    {
        $form = ['title' => 'و', 'type' => 'assignment', 'weight' => 5, 'max_score' => 10, 'due_at' => now()->addWeek(), 'max_attempts' => 1];
        $this->actingAs($this->section->instructor);
        $url = "/api/instructor/sections/{$this->section->id}/assessments";
        $this->postJson($url, $form + ['file_types' => ['exe']])->assertUnprocessable();
        $this->postJson($url, $form + ['file_types' => ['pdf', 'zip']])->assertCreated()->assertJsonPath('assessment.file_types', ['pdf', 'zip']);
    }
}
