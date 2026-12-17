<?php

namespace App\Http\Controllers;

use App\Models\AiInteraction;
use App\Models\Section;
use App\Models\Submission;
use App\Services\LearningAssistant;
use App\Services\StudentStatistics;
use Illuminate\Http\Request;

class AssistantController extends Controller
{
    public function __construct(private LearningAssistant $assistant) {}

    public function history(Request $request, Section $section)
    {
        $this->authorize('learn', $section);

        return [
            'live' => $this->assistant->isLive(),
            'turns' => AiInteraction::where(['user_id' => $request->user()->id, 'section_id' => $section->id, 'type' => 'chat'])->where('status', '!=', 'failed')->latest('id')->take(30)->get()->reverse()->values()->map($this->present(...)),
        ];
    }

    public function chat(Request $request, Section $section)
    {
        $this->authorize('learn', $section);
        $data = $request->validate(['question' => 'required|string|min:3|max:1000']);

        return $this->present($this->assistant->chat($request->user(), $section, $data['question']));
    }

    public function advice(Request $request, StudentStatistics $statistics)
    {
        return $this->present($this->assistant->studyAdvice($request->user(), $statistics->build($request->user())));
    }

    public function draftQuestions(Request $request, Section $section)
    {
        $this->authorize('manage', $section);
        $options = $request->validate([
            'module_ids' => 'required|array|min:1', 'module_ids.*' => 'integer', 'count' => 'required|integer|between:1,15',
            'type' => 'required|in:choice,true_false,short,mixed', 'difficulty' => 'required|in:easy,medium,hard',
        ]);

        return $this->present($this->assistant->draftQuestions($request->user(), $section, $options));
    }

    public function suggestGrade(Request $request, Submission $submission)
    {
        $this->authorize('grade', $submission);
        abort_unless(filled($submission->body), 422, __('portal.needs_content'));

        return $this->present($this->assistant->suggestGrade($request->user(), $submission));
    }

    private function present(AiInteraction $row): array
    {
        return ['id' => $row->id, 'input' => $row->input, 'output' => $row->output, 'demo' => $row->status === 'demo', 'created_at' => $row->created_at];
    }
}
