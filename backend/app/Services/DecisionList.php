<?php

namespace App\Services;

use App\Models\AcademicTerm;
use App\Models\Course;
use App\Models\Payment;
use App\Models\Section;
use App\Models\User;
use Illuminate\Support\Collection;

/** What needs a decision from one Computer Center member. They see only what their permissions let them decide. */
class DecisionList
{
    public function __construct(private PaymentDesk $desk) {}

    /** Share of seats taken before a section counts as nearly full. */
    private const NEARLY_FULL = 0.85;

    /** Students normally settle their courses in the first weeks of a term. */
    private const ENROLLMENT_WEEKS = 3;

    private const NEXT_TERM_WEEKS = 6;

    /** @return Collection<int, array> people who are waiting first, longest wait first, then what the calendar raises */
    public function build(User $member): Collection
    {
        $term = AcademicTerm::current();
        $requests = collect()
            ->concat($member->permitted('accounts') ? $this->accounts() : [])
            ->concat($member->permitted('courses') ? $this->courses() : [])
            ->concat($member->permitted('payments') ? $this->payments() : [])
            ->sortBy('since');

        return $requests
            ->concat($member->permitted('courses') ? $this->terms($term) : [])
            ->concat($member->permitted('enrollment') ? $this->unfinishedGrades() : [])
            ->concat($member->permitted('enrollment') && $term?->enrollment_open ? $this->fullSections($term) : [])
            ->values();
    }

    private function accounts(): Collection
    {
        return User::with('instructorProfile.department:id,name,name_en')->where('role', 'instructor')->where('status', 'pending')->where('is_deleted', false)->get()->toBase()->map(fn (User $u) => [
            'kind' => 'account', 'id' => $u->id, 'since' => $u->created_at, 'person' => $u->name, 'email' => $u->email,
            'rank' => $u->instructorProfile?->rank, 'department' => $u->instructorProfile?->department,
        ]);
    }

    private function courses(): Collection
    {
        return Course::with('department:id,name,name_en', 'prerequisite:id,code,name,name_en', 'creator:id,name')->where('status', 'pending')->get()->toBase()->map(fn (Course $c) => [
            'kind' => 'course', 'since' => $c->updated_at, 'person' => $c->creator?->name,
            ...$c->only(['id', 'code', 'name', 'name_en', 'description', 'description_en', 'credit_hours', 'department', 'prerequisite']),
        ]);
    }

    private function payments(): Collection
    {
        return $this->desk->unmatched()->toBase()->map(fn (Payment $p) => [
            'kind' => 'payment', 'id' => $p->id, 'since' => $p->paid_at, 'person' => $p->student->name, 'amount' => $p->amount, 'currency' => $p->currency, 'course' => $p->section->course,
        ]);
    }

    private function terms(?AcademicTerm $term): array
    {
        if (! $term) {
            return [['kind' => 'no_term', 'id' => 0]];
        }
        $items = [];
        if ($term->enrollment_open && $term->starts_on->copy()->addWeeks(self::ENROLLMENT_WEEKS)->isPast()) {
            $items[] = ['kind' => 'enrollment_open', 'id' => $term->id, 'term' => $term, 'week' => intdiv((int) $term->starts_on->diffInDays(now()), 7) + 1];
        }
        if (now()->addWeeks(self::NEXT_TERM_WEEKS)->gte($term->ends_on) && ! AcademicTerm::where('starts_on', '>', $term->starts_on)->exists()) {
            $items[] = ['kind' => 'next_term', 'id' => $term->id, 'term' => $term];
        }

        return $items;
    }

    /** Terms that ended while some students still have no approved final grade. */
    private function unfinishedGrades(): Collection
    {
        $open = fn ($q) => $q->where('status', 'enrolled');

        return Section::with('course:id,code,name,name_en', 'instructor:id,name', 'term')->whereHas('term', fn ($q) => $q->whereDate('ends_on', '<', today()))
            ->whereHas('enrollments', $open)->withCount(['enrollments as open_count' => $open])->get()->toBase()->map(fn (Section $s) => [
                'kind' => 'grades', 'id' => $s->id, 'number' => $s->number, 'course' => $s->course, 'instructor' => $s->instructor, 'term' => $s->term->only(['id', 'name', 'name_en', 'ends_on']), 'students' => $s->open_count,
            ]);
    }

    private function fullSections(AcademicTerm $term): Collection
    {
        return Section::with('course:id,code,name,name_en', 'instructor:id,name')->where('academic_term_id', $term->id)->where('status', 'open')
            ->withCount(['enrollments as taken' => fn ($q) => $q->where('status', 'enrolled')])->get()->toBase()->filter(fn (Section $s) => $s->taken >= $s->capacity * self::NEARLY_FULL)
            ->sortBy(fn (Section $s) => $s->capacity - $s->taken)->map(fn (Section $s) => [
                'kind' => 'seats', 'taken' => $s->taken, ...$s->only(['id', 'number', 'capacity', 'status', 'course_id', 'academic_term_id', 'instructor_id', 'course', 'instructor']),
            ])->values();
    }
}
