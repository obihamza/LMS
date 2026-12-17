<?php

namespace App\Console\Commands;

use App\Models\AcademicTerm;
use App\Models\AttendanceRecord;
use App\Models\Enrollment;
use App\Models\LessonProgress;
use App\Models\Message;
use App\Models\Section;
use App\Models\Submission;
use App\Models\User;
use App\Notifications\PortalNotice;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/** Gives one new, empty student account a full set of invented records. Nobody else's records change. */
class FillDemoStudent extends Command
{
    protected $signature = 'demo:fill-student {email : The email of a student account with no courses}';

    protected $description = 'Fill an empty student account with demo data (not for production)';

    /** Course codes by term, oldest first, with the final mark. */
    private const PAST = [
        ['CS101' => 88, 'EE110' => 91.5, 'MA101' => 79, 'EN101' => 84.5, 'MG101' => 76],
        ['MA210' => 72.5, 'MG230' => 81],
    ];

    /** Percentages for the first assignment, quiz and midterm. Null means never handed in. */
    private const NOW = [
        'CS201' => [90, 100, 87], 'SE210' => [85, 67, 82], 'CE120' => [78, 67, 74], 'EN210' => [93, 100, 89], 'AC101' => [null, 33, 61],
    ];

    public function handle(): int
    {
        if (app()->isProduction()) {
            $this->error('Demo data is not available in production.');

            return self::FAILURE;
        }
        $student = User::where('email', $this->argument('email'))->where('role', 'student')->with('studentProfile')->first();
        if (! $student?->studentProfile) {
            $this->error('No student account uses this email.');

            return self::FAILURE;
        }
        if ($student->enrollments()->exists()) {
            $this->error('This account already has courses. Nothing was changed.');

            return self::FAILURE;
        }
        $past = AcademicTerm::where('is_current', false)->orderBy('starts_on')->take(2)->get();
        $current = AcademicTerm::current();
        $find = fn (?AcademicTerm $term, array $codes) => Section::with('course')->where('academic_term_id', $term?->id)->whereHas('course', fn ($q) => $q->whereIn('code', $codes))->get()->keyBy('course.code');
        $sections = $find($current, array_keys(self::NOW));
        if ($sections->count() < count(self::NOW) || $past->count() < 2) {
            $this->error('The demo courses are missing. Run the database seeder first.');

            return self::FAILURE;
        }

        DB::transaction(function () use ($student, $past, $find, $sections) {
            mt_srand($student->id);
            $student->studentProfile->update(['level' => 2, 'target_gpa' => 3.5]);
            foreach (self::PAST as $i => $marks) {
                foreach ($find($past[$i], array_keys($marks)) as $code => $section) {
                    Enrollment::create(['student_id' => $student->id, 'section_id' => $section->id, 'status' => 'completed', 'final_score' => $marks[$code], 'finalized_at' => $past[$i]->ends_on]);
                }
            }
            foreach ($sections as $code => $section) {
                Enrollment::create(['student_id' => $student->id, 'section_id' => $section->id]);
                $this->attend($section, $student, $code);
                $this->study($section, $student, $code);
                $this->gradedWork($section, $student, self::NOW[$code]);
            }
            $this->openWork($sections, $student);
            $this->mail($sections['CS201'], $student);
        });
        $this->info('Done. Every record added is invented.');

        return self::SUCCESS;
    }

    private function attend(Section $section, User $student, string $code): void
    {
        $missed = ['CS201' => [3, 19], 'SE210' => [8], 'CE120' => [5, 12], 'EN210' => [], 'AC101' => [2, 9, 14, 17]][$code];
        $sessions = $section->classSessions()->where('starts_at', '<', now())->has('records')->get();
        foreach ($sessions as $i => $session) {
            $status = in_array($i, $missed) ? 'absent' : (mt_rand(1, 100) <= 6 ? 'late' : 'present');
            $excuse = match (true) {
                $code === 'CS201' && $i === 3 => ['status' => 'excused', 'excuse_text' => 'مراجعة طبية', 'excuse_status' => 'accepted'],
                $code === 'CS201' && $i === 19 => ['excuse_text' => 'تأخرت حافلة الجامعة بسبب إغلاق الطريق.', 'excuse_status' => 'pending'],
                default => [],
            };
            AttendanceRecord::create($excuse + ['class_session_id' => $session->id, 'student_id' => $student->id, 'status' => $status]);
        }
    }

    private function study(Section $section, User $student, string $code): void
    {
        $lessons = $section->modules()->with(['lessons' => fn ($q) => $q->orderBy('position')])->get()->flatMap->lessons->values();
        $done = (int) round($lessons->count() * ['CS201' => 0.7, 'SE210' => 0.6, 'CE120' => 0.5, 'EN210' => 0.8, 'AC101' => 0.35][$code]);
        foreach ($lessons->take($done) as $i => $lesson) {
            $when = now()->subDays(max(1, (int) round(65 * (1 - $i / $done))))->setTime(mt_rand(8, 18), mt_rand(0, 59));
            $row = new LessonProgress(['lesson_id' => $lesson->id, 'student_id' => $student->id, 'position_seconds' => 0, 'seconds_spent' => (int) ($lesson->duration_minutes * 60 * mt_rand(70, 120) / 100), 'completed_at' => $when]);
            $row->forceFill(['created_at' => $when, 'updated_at' => $when])->save();
        }
    }

    private function gradedWork(Section $section, User $student, array $marks): void
    {
        $past = $section->assessments()->published()->where('due_at', '<', now())->get()->keyBy('type');
        foreach (['assignment', 'quiz', 'exam'] as $i => $type) {
            $work = $past->get($type);
            if (! $work || $marks[$i] === null) {
                continue;
            }
            $when = $work->due_at->copy()->subHours($type === 'exam' ? 0 : mt_rand(4, 40));
            $submission = Submission::create([
                'assessment_id' => $work->id, 'student_id' => $student->id, 'status' => 'graded', 'submitted_at' => $when, 'score' => round($marks[$i] * $work->max_score / 100),
                'started_at' => $type === 'quiz' ? $when->copy()->subMinutes(7) : null, 'graded_by' => $section->instructor_id, 'graded_at' => $when->copy()->addDays(4), 'published_at' => $when->copy()->addDays(4),
                ...($type === 'assignment' ? [
                    'body' => 'أشرح في هذا الحل الفكرة الأساسية بكلماتي، ثم أطبقها على مثال من مختبر الكهرباء وأناقش النتيجة.',
                    'rubric_scores' => [$a = round($marks[$i] * 0.5), $b = round($marks[$i] * 0.3), $marks[$i] - $a - $b],
                    'feedback' => $marks[$i] >= 85 ? 'عمل ممتاز، والمثال من تخصصك موفق.' : 'فهم جيد. وسّع مناقشة النتيجة.',
                ] : []),
            ]);
            if ($type === 'quiz') {
                foreach ($work->questions as $n => $question) {
                    $right = $n < $submission->score;
                    $submission->answers()->create(['question_id' => $question->id, 'score' => $right ? $question->points : 0, 'answer' => $right ? $question->correct_answer : collect($question->options)->first(fn ($o) => $o !== $question->correct_answer)]);
                }
            }
        }
    }

    /** The second assignments, one at each stage, so the first page has something to say. */
    private function openWork($sections, User $student): void
    {
        $add = function (string $code, array $data) use ($sections, $student) {
            $work = $sections[$code]->assessments()->published()->where('type', 'assignment')->where('due_at', '>', now())->first();

            return $work ? Submission::create($data + ['assessment_id' => $work->id, 'student_id' => $student->id]) : null;
        };
        $returned = $add('CS201', [
            'status' => 'returned', 'submitted_at' => now()->subDays(2), 'body' => 'استخدمت قائمة مترابطة لتخزين قراءات حساس الحرارة، فكل قراءة جديدة تضاف في آخر القائمة.',
            'feedback' => 'فكرة جميلة. ماذا يحدث عند حذف أقدم قراءة؟ أضف هذه الحالة وكلفتها.', 'resubmit_by' => now('Asia/Amman')->addDays(8)->setTime(23, 59)->utc(), 'graded_by' => $sections['CS201']->instructor_id,
        ]);
        $add('SE210', ['status' => 'draft', 'body' => 'النظام: لوحة تحكم بالإنارة في مبنى الهندسة. المستخدمون: الحارس، وفني الصيانة.']);
        $add('CE120', ['status' => 'submitted', 'submitted_at' => now()->subHours(20), 'body' => 'حللت القوى المؤثرة على عمود إنارة في ساحة الجامعة، ورسمت مخطط الجسم الحر.']);
        if ($returned) {
            $student->notify(new PortalNotice('أُعيد عملك للتعديل', $returned->assessment->title, "/app/assessments/$returned->assessment_id"));
        }
    }

    private function mail(Section $section, User $student): void
    {
        $teacher = $section->instructor_id;
        foreach ([[$student->id, $teacher, 'مرحباً دكتور، أنا من الهندسة الكهربائية. هل يناسب أن يكون مثالي من الأنظمة المدمجة؟', 52, true], [$teacher, $student->id, 'بالتأكيد، بشرط أن توضح سبب اختيارك للقائمة المترابطة.', 49, false]] as [$from, $to, $body, $hours, $read]) {
            $message = new Message(['sender_id' => $from, 'recipient_id' => $to, 'body' => $body, 'read_at' => $read ? now()->subHours($hours - 1) : null]);
            $message->forceFill(['created_at' => now()->subHours($hours), 'updated_at' => now()->subHours($hours)])->save();
        }
    }
}
