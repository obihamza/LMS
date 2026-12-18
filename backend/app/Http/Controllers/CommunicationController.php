<?php

namespace App\Http\Controllers;

use App\Models\AcademicTerm;
use App\Models\Announcement;
use App\Models\Assessment;
use App\Models\ClassSession;
use App\Models\Message;
use App\Models\Section;
use App\Models\User;
use App\Notifications\PortalNotice;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

class CommunicationController extends Controller
{
    /** Classes, deadlines, exams and university events in one feed. */
    public function calendar(Request $request)
    {
        $range = $request->validate(['from' => 'required|date', 'to' => 'required|date|after:from']);
        $between = [$request->date('from'), $request->date('to')->min($request->date('from')->addDays(62))];
        $sections = $this->mySections($request->user())->with('course:id,code,name,name_en')->get()->keyBy('id');
        $course = fn ($id) => $sections->get($id)?->course->only(['code', 'name', 'name_en']);

        $items = collect();
        foreach (ClassSession::whereIn('section_id', $sections->keys())->whereBetween('starts_at', $between)->get() as $s) {
            $items->push(['id' => "class-$s->id", 'kind' => 'class', 'title' => $s->topic, 'starts_at' => $s->starts_at, 'ends_at' => $s->ends_at, 'room' => $s->room, 'course' => $course($s->section_id), 'link' => "/app/sections/$s->section_id"]);
        }
        foreach (Assessment::published()->whereIn('section_id', $sections->keys())->whereBetween('due_at', $between)->get() as $a) {
            $items->push(['id' => "work-$a->id", 'kind' => $a->type, 'title' => $a->title, 'starts_at' => $a->due_at, 'room' => $a->room, 'course' => $course($a->section_id), 'link' => "/app/assessments/$a->id"]);
        }
        foreach (Announcement::whereNull('section_id')->whereBetween('event_at', $between)->get() as $e) {
            $items->push(['id' => "event-$e->id", 'kind' => 'event', 'title' => $e->title, 'starts_at' => $e->event_at, 'link' => '/app/announcements']);
        }

        return ['items' => $items->sortBy('starts_at')->values()];
    }

    public function announcements(Request $request)
    {
        $user = $request->user();

        return ['announcements' => Announcement::with('author:id,name,role', 'section.course:id,code,name,name_en')
            ->where(fn ($q) => $q->whereNull('section_id')->orWhereIn('section_id', $this->mySections($user)->select('sections.id')))
            ->latest()->take(40)->get()];
    }

    public function notifications(Request $request)
    {
        return ['notifications' => $request->user()->notifications()->take(50)->get()->map(fn ($n) => [
            'id' => $n->id, ...$n->data, 'read_at' => $n->read_at, 'created_at' => $n->created_at,
        ])];
    }

    public function readNotifications(Request $request)
    {
        $data = $request->validate(['id' => 'nullable|uuid']);
        $request->user()->unreadNotifications()->when($data['id'] ?? null, fn ($q, $id) => $q->where('id', $id))->update(['read_at' => now()]);

        return ['unread' => $request->user()->unreadNotifications()->count()];
    }

    public function conversations(Request $request)
    {
        $me = $request->user();
        $messages = Message::where('sender_id', $me->id)->orWhere('recipient_id', $me->id)->latest('id')->take(500)->get();
        $threads = $messages->groupBy(fn ($m) => $m->sender_id === $me->id ? $m->recipient_id : $m->sender_id);
        $people = User::whereIn('id', $threads->keys())->get(['id', 'name', 'role', 'photo_path'])->append('photo')->keyBy('id');

        return [
            'conversations' => $threads->map(fn ($rows, $id) => [
                'user' => $people[$id], 'last' => $rows->first()->only(['body', 'created_at', 'sender_id']),
                'unread' => $rows->where('recipient_id', $me->id)->whereNull('read_at')->count(),
            ])->values(),
            'contacts' => $this->contacts($me)->orderBy('name')->get(['id', 'name', 'role']),
        ];
    }

    public function thread(Request $request, User $user)
    {
        $me = $request->user();
        $query = Message::where(fn ($q) => $q->where(['sender_id' => $me->id, 'recipient_id' => $user->id])->orWhere(fn ($q) => $q->where(['sender_id' => $user->id, 'recipient_id' => $me->id])));
        abort_unless($this->mayWrite($me, $user) || (clone $query)->exists(), 403, __('portal.forbidden'));
        Message::where(['sender_id' => $user->id, 'recipient_id' => $me->id])->whereNull('read_at')->update(['read_at' => now()]);

        return ['user' => $user->only(['id', 'name', 'role', 'photo']), 'messages' => $query->orderBy('id')->take(300)->get(['id', 'sender_id', 'body', 'read_at', 'created_at'])];
    }

    public function send(Request $request, User $user)
    {
        $me = $request->user();
        $data = $request->validate(['body' => 'required|string|max:3000']);
        // A person who wrote to you may always be answered.
        abort_unless($this->mayWrite($me, $user) || Message::where(['sender_id' => $user->id, 'recipient_id' => $me->id])->exists(), 403, __('portal.forbidden'));
        $message = Message::create($data + ['sender_id' => $me->id, 'recipient_id' => $user->id]);
        $user->notify(new PortalNotice(__('portal.notice.message'), $me->name, "/app/messages/$me->id"));

        return response()->json(['message_row' => $message->only(['id', 'sender_id', 'body', 'read_at', 'created_at'])], 201);
    }

    private function mayWrite(User $me, User $other): bool
    {
        return $this->contacts($me)->whereKey($other->id)->exists();
    }

    /** Students reach their instructors and the Computer Center, never each other. */
    private function contacts(User $me): Builder
    {
        $term = AcademicTerm::current()?->id;

        return User::active()->whereKeyNot($me->id)->when(! $me->isAdmin(), fn ($q) => $q->where(function ($q) use ($me, $term) {
            $q->where('role', 'admin');
            $me->isStudent()
                ? $q->orWhereHas('taughtSections', fn ($q) => $q->where('academic_term_id', $term)->whereHas('enrollments', fn ($q) => $q->where('student_id', $me->id)->where('status', 'enrolled')))
                : $q->orWhereHas('enrollments', fn ($q) => $q->where('status', 'enrolled')->whereHas('section', fn ($q) => $q->where('instructor_id', $me->id)));
        }));
    }

    private function mySections(User $user): Builder
    {
        return match ($user->role) {
            'student' => Section::whereHas('enrollments', fn ($q) => $q->where('student_id', $user->id)->where('status', 'enrolled')),
            'instructor' => Section::where('instructor_id', $user->id)->whereHas('term', fn ($q) => $q->where('is_current', true)),
            default => Section::whereRaw('1 = 0'),
        };
    }
}
