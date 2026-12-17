<?php

namespace App\Services;

use App\Models\Assessment;
use App\Models\AttendanceRecord;
use App\Models\Message;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/** Everyone who is waiting for something from one instructor, longest wait first. */
class WaitingList
{
    /** @return array{counts: array<string, int>, people: Collection<int, array>} one row per person, whatever they are waiting for */
    public function build(User $instructor): array
    {
        $items = $this->submissions($instructor)->concat($this->excuses($instructor))->concat($this->messages($instructor));

        return [
            'counts' => ['submission' => 0, 'excuse' => 0, 'message' => 0, ...$items->countBy('kind')],
            'people' => $items->groupBy('person.id')->map(function (Collection $rows) {
                $rows = $rows->sortBy('since')->values();

                return [...$rows[0]['person']->only(['id', 'name', 'photo']), 'since' => $rows[0]['since'], 'items' => $rows->map(fn ($row) => collect($row)->except('person'))];
            })->sortBy('since')->values(),
        ];
    }

    /** Grades already decided but not yet visible to the students, by assessment. */
    public function unpublished(User $instructor): Collection
    {
        $graded = fn ($q) => $q->where('status', 'graded')->whereNull('published_at');

        return Assessment::with('section.course:id,code,name,name_en')->whereHas('section', fn ($q) => $q->where('instructor_id', $instructor->id))
            ->whereHas('submissions', $graded)->withCount(['submissions as ready' => $graded])->orderBy('due_at')->get(['id', 'section_id', 'title', 'type', 'due_at']);
    }

    private function submissions(User $instructor): Collection
    {
        return Submission::with('student:id,name,photo_path', 'assessment:id,section_id,title,type', 'assessment.section.course:id,code,name,name_en')
            ->where('status', 'submitted')->whereHas('assessment.section', fn ($q) => $q->where('instructor_id', $instructor->id))->get()
            ->map(fn (Submission $s) => [
                'kind' => 'submission', 'id' => $s->id, 'person' => $s->student, 'since' => $s->submitted_at, 'title' => $s->assessment->title, 'type' => $s->assessment->type,
                'course' => $s->assessment->section->course, 'is_late' => $s->is_late, 'attempt' => $s->attempt,
            ])->toBase();
    }

    private function excuses(User $instructor): Collection
    {
        return AttendanceRecord::with('student:id,name,photo_path', 'classSession:id,section_id,starts_at', 'classSession.section.course:id,code,name,name_en')
            ->where('excuse_status', 'pending')->whereIn('class_session_id', fn ($q) => $q->select('class_sessions.id')->from('class_sessions')
            ->join('sections', 'sections.id', '=', 'class_sessions.section_id')->where('sections.instructor_id', $instructor->id))->get()
            ->map(fn (AttendanceRecord $r) => [
                'kind' => 'excuse', 'id' => $r->id, 'person' => $r->student, 'since' => $r->updated_at, 'text' => $r->excuse_text, 'has_file' => (bool) $r->excuse_file,
                'absent_on' => $r->classSession->starts_at, 'section_id' => $r->classSession->section_id, 'course' => $r->classSession->section->course,
            ])->toBase();
    }

    /** One entry per sender, however many messages they left unread. */
    private function messages(User $instructor): Collection
    {
        return Message::with('sender:id,name,photo_path')->where('recipient_id', $instructor->id)->whereNull('read_at')->orderBy('id')->get()->groupBy('sender_id')
            ->map(fn (Collection $rows) => [
                'kind' => 'message', 'id' => $rows->last()->id, 'person' => $rows[0]->sender, 'since' => $rows[0]->created_at, 'text' => $rows->last()->body, 'count' => $rows->count(),
            ])->values()->toBase();
    }

    /** When the instructor last wrote to each of these students. */
    public function lastContact(User $instructor, Collection $studentIds): Collection
    {
        return Message::where('sender_id', $instructor->id)->whereIn('recipient_id', $studentIds)->selectRaw('recipient_id, max(created_at) as at')->groupBy('recipient_id')
            ->pluck('at', 'recipient_id')->map(fn ($at) => Carbon::parse($at));
    }
}
