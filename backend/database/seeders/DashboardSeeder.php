<?php

namespace Database\Seeders;

use App\Models\{AcademicTerm, Announcement, AuditLog, Course, Enrollment, Message, Payment, Section, Submission, User};
use App\Notifications\PortalNotice;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Optional local fixtures for the four existing demonstration logins. */
class DashboardSeeder extends DatabaseSeeder
{
    public function run(): void
    {
        throw_unless(app()->environment('local', 'testing'), 'Only run on a demo database.');
        $this->catalogue = require __DIR__.'/data/courses.php';
        $this->sources = require __DIR__.'/data/sources.php';
        mt_srand(430);
        DB::transaction(function () {
            $account = fn ($alias) => User::active()->where('email', $alias.'@velmont.test')->sole();
            $admin = $account('demo.admin');
            $teacher = $account('demo.instructor');
            $head = $account('head.cs');
            $student = $account('demo.student');
            throw_unless($admin->isAdmin() && $head->isDepartmentHead() && $teacher->isInstructor() && $student->isStudent(), 'Check demo accounts.');
            $term = AcademicTerm::current();
            $start = Carbon::parse($term->starts_on->toDateString(), 'Asia/Amman');
            if ($student->enrollments()->exists()) {
                return;
            }
            $student->studentProfile->update(['level' => 2, 'target_gpa' => 3.5]);
            $teacher->instructorProfile->update(['office' => 'IT 214', 'office_hours' => 'Sun, Tue 11:00–12:30', 'bio' => 'Lecturer in algorithms and software design. My labs use practical examples to compare the cost of different data structures.']);
            $head->instructorProfile->update(['office' => 'IT 301', 'office_hours' => 'Mon, Wed 10:00–11:30', 'bio' => 'Computer Science department chair and professor of database systems. My work focuses on data modeling and query performance.']);

            foreach (['CS101' => 91, 'MA101' => 82, 'EN101' => 87, 'MA210' => 85, 'EN210' => 90, 'SE210' => 88] as $code => $score) {
                $past = Section::whereHas('course', fn ($q) => $q->where('code', $code))
                    ->whereHas('term', fn ($q) => $q->where('ends_on', '<', $term->starts_on))->firstOrFail();
                $this->enrol($student->id, $past, $score);
            }

            // Reuse eligible fictional classmates without moving anyone out of a section.
            $peers = User::active()->where('role', 'student')->where('id', '!=', $student->id)
                ->where('email', 'like', 's___@velmont.test')
                ->whereHas('enrollments', fn ($q) => $q->where('status', 'completed')->where('final_score', '>=', 50)
                    ->whereHas('section.course', fn ($q) => $q->where('code', 'CS101')))
                ->whereDoesntHave('enrollments', fn ($q) => $q->whereHas('section.course', fn ($q) => $q->whereIn('code', ['CS201', 'CS220'])))
                ->orderBy('id')->limit(5)->pluck('id');
            $roster = $peers->prepend($student->id)->all();
            $this->students = [['user' => $student]];
            foreach ($roster as $i => $id) {
                $this->ability[$id] = [88, 91, 77, 57, 83, 70][$i];
            }

            foreach ([['CS201', $teacher, [0, 2]], ['CS220', $head, [1, 3]]] as [$code, $owner, $days]) {
                $course = Course::where('code', $code)->where('status', 'published')->sole();
                $number = 1 + $course->sections()->where('academic_term_id', $term->id)->max('number');
                $section = $course->sections()->create(['academic_term_id' => $term->id, 'instructor_id' => $owner->id, 'number' => $number, 'capacity' => 18, 'status' => 'open']);
                foreach ($roster as $id) {
                    $this->enrol($id, $section);
                }
                $this->seedContent($section, $code, $roster);
                $this->seedMeetings($section, $code, $start, $days, [16, 0], $roster);
                $this->seedAssessments($section, $code, $start, $roster);
                $task = $section->assessments()->where('type', 'assignment')->where('due_at', '>', now())->firstOrFail();
                $body = $code === 'CS201'
                    ? 'A queue processes help requests in arrival order. I tested enqueue and dequeue on an empty queue, a single item, and five consecutive requests.'
                    : 'I separated students, courses and registrations. The registration table uses a composite key to prevent duplicate enrollments.';
                Submission::create(['assessment_id' => $task->id, 'student_id' => $student->id, 'submitted_at' => now()->subHours(4), 'status' => 'submitted', 'body' => $body]);
                $event = $section->classSessions()->where('starts_at', '>', now())->orderBy('starts_at')->firstOrFail();
                Announcement::create(['author_id' => $owner->id, 'section_id' => $section->id, 'event_at' => $event->starts_at,
                    'title' => $code.' lab review', 'body' => 'Bring your assignment and one question for the review in '.$event->room.'.']);
                Message::create(['sender_id' => $student->id, 'recipient_id' => $owner->id, 'section_id' => $section->id,
                    'body' => 'I submitted my lab report. Could we go over the edge cases during office hours?']);
                Message::create(['recipient_id' => $student->id, 'sender_id' => $owner->id, 'section_id' => $section->id,
                    'body' => 'Yes, bring your test cases to my office in '.$owner->instructorProfile->office.'.']);
                $owner->notify(new PortalNotice($code.' · New submission', $task->title, '/app/grading'));
                $student->notify(new PortalNotice($code.' · Lab review', $event->room, '/app/sections/'.$section->id));
                AuditLog::create(['actor_id' => $admin->id, 'action' => 'section.created', 'subject_type' => 'Section',
                    'subject_id' => $section->id, 'after' => $section->only('course_id', 'number', 'instructor_id')]);
            }

            $proposal = Course::create(['code' => 'CS325', 'name' => 'تصميم الخوارزميات', 'name_en' => 'Algorithm Design',
                'created_by' => $teacher->id, 'department_id' => $teacher->instructorProfile->department_id,
                'prerequisite_id' => Course::where('code', 'CS201')->sole()->id, 'credit_hours' => 3, 'status' => 'pending',
                'description' => 'تحليل كفاءة الخوارزميات وتطبيق البرمجة الديناميكية والخوارزميات الجشعة على مسائل عملية.']);
            $proposal->forceFill(['description_en' => 'Compare greedy algorithms and dynamic programming through scheduling, routing and resource allocation problems.'])->save();
            AuditLog::create(['actor_id' => $teacher->id, 'action' => 'course.proposed', 'subject_type' => 'Course',
                'subject_id' => $proposal->id, 'after' => $proposal->only('code', 'status')]);
            $head->notify(new PortalNotice('Proposal ready for review', $proposal->name_en, '/app/department'));
            $admin->notify(new PortalNotice('New course proposal', $proposal->name_en, '/app/approvals'));
        });
    }

    private function enrol(int $id, Section $section, ?int $score = null): void
    {
        $date = $section->term->starts_on->copy()->addHours(9);
        $entry = new Enrollment(['student_id' => $id, 'section_id' => $section->id, 'status' => $score ? 'completed' : 'enrolled',
            'final_score' => $score, 'finalized_at' => $score ? $section->term->ends_on : null]);
        $entry->created_at = $date;
        $entry->save();
        if ($section->course->price > 0) {
            $receipt = new Payment(['student_id' => $id, 'section_id' => $section->id, 'amount' => $section->course->price,
                'currency' => config('services.payments.currency', 'usd'), 'provider' => 'demo', 'status' => 'paid',
                'reference' => 'demo_'.Str::uuid(), 'paid_at' => $date, 'expires_at' => $date->copy()->addHour()]);
            $receipt->created_at = $date;
            $receipt->save();
        }
    }
}
