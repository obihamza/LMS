<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Assessment;
use App\Models\AttendanceRecord;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Submission;
use App\Notifications\PortalNotice;
use App\Services\AttemptClock;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class WorkController extends Controller
{
    public function progress(Request $request, Lesson $lesson)
    {
        $this->authorize('learn', $lesson->module->section);
        $data = $request->validate(['position_seconds' => 'nullable|integer|min:0', 'seconds' => 'nullable|integer|between:0,600', 'completed' => 'nullable|boolean']);
        $row = LessonProgress::firstOrNew(['lesson_id' => $lesson->id, 'student_id' => $request->user()->id]);
        $row->position_seconds = $data['position_seconds'] ?? $row->position_seconds ?? 0;
        $row->seconds_spent = ($row->seconds_spent ?? 0) + ($data['seconds'] ?? 0);
        if (array_key_exists('completed', $data)) {
            $row->completed_at = $data['completed'] ? ($row->completed_at ?? now()) : null;
        }
        $row->save();

        return ['progress' => $row];
    }

    /** Keeps unfinished work on the server, so it can be continued on another device. The instructor cannot see it. */
    public function draft(Request $request, Assessment $assessment)
    {
        $draft = $this->saveWork($request, $assessment, false);

        return ['draft' => $draft?->only(['id', 'body', 'file_name', 'updated_at'])];
    }

    public function submit(Request $request, Assessment $assessment)
    {
        $submission = $this->saveWork($request, $assessment, true);
        if ($submission->attempt > 1) {
            $assessment->section->instructor->notify(new PortalNotice(__('portal.notice.resubmitted'), $request->user()->name.' · '.$assessment->title, "/app/grading/$submission->id"));
        }

        return $this->message('submitted', ['submission' => $submission->forStudent()], 201);
    }

    /** A draft and the final work are the same row. Handing in only changes its status. */
    private function saveWork(Request $request, Assessment $assessment, bool $final): ?Submission
    {
        $this->authorize('view', $assessment);
        $this->authorize('participate', $assessment->section);
        abort_unless($assessment->isWritten(), 422, __('portal.not_online'));
        $types = implode(',', $assessment->allowedExtensions());
        // Some programs save Office files that read as a plain ZIP. The file name still has to match.
        $contents = preg_match('/docx|pptx|xlsx/', $types) ? "$types,zip" : $types;
        abort_if($types === '' && $request->hasFile('file'), 422, __('portal.no_files'));
        $data = $request->validate([
            'body' => 'nullable|string|max:20000', 'remove_file' => 'boolean',
            'file' => ['nullable', 'file', 'max:20480', ...($types === '' ? [] : ["extensions:$types", "mimes:$contents"])],
        ], $types === '' ? [] : ['file.mimes' => __('validation.extensions', ['values' => str_replace(',', ', ', $types)])]);
        $student = $request->user();
        $stale = null;

        $work = DB::transaction(function () use ($request, $assessment, $data, $student, $final, &$stale) {
            // One request at a time per student, so two tabs cannot create two drafts.
            $assessment->section->enrollments()->where('student_id', $student->id)->lockForUpdate()->first();
            $attempts = $assessment->submissions()->where('student_id', $student->id)->orderBy('attempt')->get();
            $window = $assessment->windowFor($attempts);
            abort_unless($window['open'], 422, __('portal.'.($window['closed_because'] ?? 'forbidden')));

            $work = $attempts->firstWhere('status', 'draft') ?? new Submission([
                'assessment_id' => $assessment->id, 'student_id' => $student->id, 'attempt' => $attempts->max('attempt') + 1, 'status' => 'draft',
            ]);
            $keepsFile = $work->file_path && ! $request->boolean('remove_file');
            abort_if($final && blank($data['body'] ?? null) && ! $request->hasFile('file') && ! $keepsFile, 422, __('portal.needs_content'));

            $work->body = $data['body'] ?? null;
            if ($request->hasFile('file') || $request->boolean('remove_file')) {
                $stale = $work->file_path;
                $file = $request->file('file');
                $work->fill(['file_path' => $file?->store("submissions/$assessment->id"), 'file_name' => $file?->getClientOriginalName()]);
            }
            if ($final) {
                $work->fill(['status' => 'submitted', 'submitted_at' => now(), 'is_late' => $window['late']]);
            } elseif (blank($work->body) && ! $work->file_path) {
                $work->delete();

                return null;
            }
            $work->save();

            return $work;
        });
        if ($stale) {
            Storage::delete($stale);
        }

        return $work;
    }

    public function start(Request $request, Assessment $assessment, AttemptClock $clock)
    {
        $this->authorize('view', $assessment);
        $this->authorize('participate', $assessment->section);
        abort_unless($assessment->isOnline(), 422, __('portal.not_online'));
        abort_if($assessment->opens_at?->isFuture() ?? false, 422, __('portal.not_open'));
        abort_if($assessment->due_at->isPast(), 422, __('portal.deadline_passed'));

        $clock->closeExpired(fn ($q) => $q->where(['assessment_id' => $assessment->id, 'student_id' => $request->user()->id]));
        DB::transaction(function () use ($request, $assessment) {
            $running = $assessment->submissions()->where(['student_id' => $request->user()->id, 'status' => 'in_progress'])->exists();
            if (! $running) {
                Submission::create(['assessment_id' => $assessment->id, 'student_id' => $request->user()->id, 'attempt' => $this->nextAttempt($assessment, $request->user()->id), 'status' => 'in_progress', 'started_at' => now()]);
            }
        });

        return $this->message('saved', [], 201);
    }

    /** `final` false keeps a draft of the answers, true hands the attempt in. Time is judged by the server. */
    public function finish(Request $request, Submission $submission, AttemptClock $clock)
    {
        abort_unless($submission->student_id === $request->user()->id, 403, __('portal.forbidden'));
        $data = $request->validate(['answers' => 'present|array', 'answers.*' => 'nullable|string|max:5000', 'final' => 'required|boolean']);

        return DB::transaction(function () use ($submission, $data, $clock) {
            $submission = Submission::lockForUpdate()->find($submission->id);
            abort_unless($submission->status === 'in_progress', 422, __('portal.submitted'));

            $expired = $clock->expired($submission);
            $questions = $submission->assessment->questions->keyBy('id');

            if (! $expired) {
                foreach ($data['answers'] as $id => $answer) {
                    if ($questions->has($id)) {
                        $submission->answers()->updateOrCreate(['question_id' => $id], ['answer' => $answer]);
                    }
                }
            }
            if (! $data['final'] && ! $expired) {
                return $this->message('saved');
            }

            $clock->mark($submission, $expired ? $clock->endOf($submission) : null);

            return $this->message($expired ? 'time_over' : 'submitted', ['submission' => $submission->fresh()->forStudent()]);
        });
    }

    public function excuse(Request $request, AttendanceRecord $record)
    {
        abort_unless($record->student_id === $request->user()->id, 403, __('portal.forbidden'));
        abort_unless($record->status === 'absent' && $record->excuse_status !== 'pending', 422, __('portal.forbidden'));
        $data = $request->validate(['excuse_text' => 'required|string|min:5|max:1000', 'file' => 'nullable|file|max:5120|mimes:pdf,png,jpg,jpeg']);
        $old = $record->excuse_file;
        $record->update(['excuse_text' => $data['excuse_text'], 'excuse_file' => $request->file('file')?->store('excuses'), 'excuse_status' => 'pending']);
        if ($old) {
            Storage::delete($old);
        }
        $section = $record->classSession->section;
        $section->instructor->notify(new PortalNotice(__('portal.notice.excuse'), $request->user()->name, "/app/sections/$section->id/attendance"));

        return $this->message('sent');
    }

    private function nextAttempt(Assessment $assessment, int $studentId): int
    {
        $used = $assessment->submissions()->where('student_id', $studentId)->lockForUpdate()->count();
        abort_if($used >= $assessment->max_attempts, 422, __('portal.no_attempts'));

        return $used + 1;
    }
}
