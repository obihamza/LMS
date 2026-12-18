<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\AttendanceRecord;
use App\Models\AuditLog;
use App\Models\Section;
use App\Models\Submission;
use App\Models\User;
use App\Notifications\PortalNotice;
use App\Services\AcademicRecord;
use App\Services\AttemptClock;
use App\Services\SectionAnalytics;
use App\Services\WaitingList;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

class SectionRecordController extends Controller
{
    public function students(Section $section, SectionAnalytics $analytics)
    {
        $this->authorize('manage', $section);

        return ['students' => $analytics->students($section)];
    }

    /** One student's record inside one section, and nothing from their other courses. */
    public function student(Request $request, Section $section, User $user, AcademicRecord $record, WaitingList $waiting)
    {
        $this->authorize('manage', $section);
        $student = $section->students()->with('studentProfile:id,user_id,student_number')->where('users.id', $user->id)->firstOrFail();
        $attempts = Submission::where('student_id', $student->id)->whereIn('assessment_id', $section->assessments()->select('id'))->where('status', '!=', 'draft')->orderBy('attempt')->get()->groupBy('assessment_id');
        $summary = $record->sectionSummary($section, $student);

        return [
            'section' => $section->only(['id', 'number']) + ['course' => $section->course->only(['code', 'name', 'name_en'])],
            'student' => $student->only(['id', 'name', 'email', 'photo']) + ['student_number' => $student->studentProfile?->student_number],
            'summary' => $summary + ['last_contact' => $waiting->lastContact($request->user(), collect([$student->id]))->first()],
            'assessments' => $section->assessments()->published()->get()->map(function ($a) use ($attempts) {
                $mine = $attempts->get($a->id, collect());
                $last = $mine->last();

                return $a->only(['id', 'title', 'type', 'weight', 'max_score', 'due_at']) + [
                    'state' => $last?->status === 'graded' && ! $last->published_at ? 'unpublished' : $a->stateFor($mine),
                    'score' => $mine->whereNotNull('score')->max('score'), 'is_late' => (bool) $last?->is_late, 'submission_id' => $last && $last->status !== 'in_progress' ? $last->id : null,
                ];
            }),
            'attendance' => AttendanceRecord::with('classSession:id,starts_at,topic')->where('student_id', $student->id)->where('status', '!=', 'present')
                ->whereHas('classSession', fn ($q) => $q->where('section_id', $section->id))->get()->sortByDesc('classSession.starts_at')->values()
                ->map(fn ($r) => $r->only(['id', 'status', 'excuse_text', 'excuse_status']) + ['session_id' => $r->classSession->id, 'starts_at' => $r->classSession->starts_at, 'topic' => $r->classSession->topic]),
        ];
    }

    public function gradebook(Section $section, AcademicRecord $record, AttemptClock $clock)
    {
        $this->authorize('manage', $section);
        $clock->closeExpired(fn ($q) => $q->whereIn('assessment_id', $section->assessments()->select('id')));
        $assessments = $section->assessments()->published()->get();
        $grades = $record->bestGrades($section, null, false);

        return [
            'assessments' => $assessments->map->only(['id', 'title', 'type', 'weight', 'max_score']),
            'total_weight' => $assessments->sum('weight'),
            'students' => $section->students()->with('studentProfile:id,user_id,student_number')->orderBy('name')->get()->map(fn ($s) => [
                'id' => $s->id, 'name' => $s->name, 'student_number' => $s->studentProfile?->student_number, 'final_score' => $s->pivot->final_score,
                'current' => $record->currentGrade($assessments, $grades->get($s->id)),
                'scores' => $grades->get($s->id, collect())->map(fn ($g) => ['id' => $g->id, 'score' => $g->score, 'published' => (bool) $g->published_at]),
            ]),
        ];
    }

    public function analytics(Section $section, SectionAnalytics $analytics)
    {
        $this->authorize('manage', $section);

        return $analytics->build($section);
    }

    /** Turns the gradebook into official marks. Requires a complete, fully published gradebook. */
    public function finalize(Section $section, AcademicRecord $record, AttemptClock $clock)
    {
        $this->authorize('manage', $section);
        $clock->closeExpired(fn ($q) => $q->whereIn('assessment_id', $section->assessments()->select('id')));
        $assessments = $section->assessments()->published()->get();
        // Official marks are calculated only after every assessment contributes its full weight.
        abort_unless(abs($assessments->sum('weight') - 100) < 0.01, 422, __('portal.weights', ['total' => $assessments->sum('weight')]));
        // Returned work that was later handed in again no longer waits for a grade.
        $open = Submission::whereIn('assessment_id', $assessments->pluck('id'))->whereIn('status', ['submitted', 'returned', 'graded'])->whereNull('published_at')
            ->whereNotExists(fn ($q) => $q->from('submissions as newer')->whereColumn('newer.assessment_id', 'submissions.assessment_id')->whereColumn('newer.student_id', 'submissions.student_id')
                ->whereColumn('newer.attempt', '>', 'submissions.attempt')->where('newer.status', '!=', 'draft')->where('submissions.status', 'returned'))->count();
        abort_if($open > 0, 422, __('portal.ungraded', ['count' => $open]));
        abort_if($assessments->contains(fn ($a) => $a->due_at->isFuture()), 422, __('portal.deadlines_ahead'));

        DB::transaction(function () use ($section, $record, $assessments) {
            $grades = $record->bestGrades($section);
            foreach ($section->enrollments()->where('status', 'enrolled')->with('student')->get() as $enrollment) {
                $enrollment->update(['final_score' => $record->finalGrade($assessments, $grades->get($enrollment->student_id)), 'status' => 'completed', 'finalized_at' => now()]);
                $enrollment->student->notify(new PortalNotice(__('portal.notice.finalized'), $section->course->name, '/app/statistics'));
            }
            AuditLog::record('grades.finalized', $section);
        });

        return $this->message('finalized');
    }

    /** With student_ids the notice goes to those students only. Otherwise it is posted to the whole section. */
    public function notify(Request $request, Section $section)
    {
        $this->authorize('manage', $section);
        $data = $request->validate(['title' => 'required|string|max:150', 'body' => 'required|string|max:3000', 'student_ids' => 'nullable|array|min:1|max:500', 'student_ids.*' => 'integer|distinct']);
        $students = $section->students()->when($data['student_ids'] ?? null, fn ($q, $ids) => $q->whereIn('users.id', $ids))->get();
        // One id from outside the section refuses the whole request, rather than quietly sending to fewer people.
        abort_if(isset($data['student_ids']) && $students->count() !== count($data['student_ids']), 404);
        if (! isset($data['student_ids'])) {
            Announcement::create(['author_id' => $request->user()->id, 'section_id' => $section->id, 'title' => $data['title'], 'body' => $data['body']]);
        }
        Notification::send($students, new PortalNotice($data['title'], $data['body'], "/app/sections/$section->id/announcements"));

        return $this->message('sent', [], 201);
    }
}
