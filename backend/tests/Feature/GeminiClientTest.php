<?php

namespace Tests\Feature;

use App\Services\GeminiClient;
use Illuminate\Config\Repository;
use Illuminate\Container\Container;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Facade;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\TestCase;
use RuntimeException;

class GeminiClientTest extends TestCase
{
    private const URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

    private const SCHEMA = [
        'type' => 'object',
        'properties' => ['answer' => ['type' => 'string']],
        'required' => ['answer'],
        'additionalProperties' => false,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $container = new Container;
        Container::setInstance($container);
        $container->instance('config', new Repository);
        $container->instance(Factory::class, new Factory);
        Facade::clearResolvedInstances();
        Facade::setFacadeApplication($container);
        config(['services.gemini.key' => 'test-only-key', 'services.gemini.model' => 'gemini-3.5-flash-lite']);
        Http::preventStrayRequests();
    }

    protected function tearDown(): void
    {
        Facade::clearResolvedInstances();
        Facade::setFacadeApplication(null);
        Container::setInstance(null);
        parent::tearDown();
    }

    public function test_it_maps_conversation_roles_and_requests_structured_json(): void
    {
        Http::fake([self::URL => Http::response(['candidates' => [[
            'finishReason' => 'STOP',
            'content' => ['parts' => [
                ['text' => 'internal thought', 'thought' => true],
                ['text' => '{"answer":"Course explanation"}'],
            ]],
        ]]])]);

        $result = app(GeminiClient::class)->generate('Teach from the course.', [
            ['role' => 'user', 'content' => 'First question'],
            ['role' => 'assistant', 'content' => 'First answer'],
            ['role' => 'user', 'content' => 'Follow-up'],
        ], self::SCHEMA);

        $this->assertSame(['answer' => 'Course explanation'], $result);
        Http::assertSent(function (Request $request) {
            return $request->url() === self::URL
                && $request->hasHeader('x-goog-api-key', 'test-only-key')
                && $request['systemInstruction']['parts'][0]['text'] === 'Teach from the course.'
                && array_column($request['contents'], 'role') === ['user', 'model', 'user']
                && $request['generationConfig']['responseMimeType'] === 'application/json'
                && $request['generationConfig']['responseJsonSchema'] === self::SCHEMA;
        });
    }

    public function test_it_rejects_invalid_structured_results(): void
    {
        Http::fake([self::URL => Http::response(['candidates' => [[
            'finishReason' => 'STOP',
            'content' => ['parts' => [['text' => '{"answer":42}']]],
        ]]])]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('Gemini returned invalid structured data.');
        app(GeminiClient::class)->generate('Teach.', [['role' => 'user', 'content' => 'Question']], self::SCHEMA);
    }

    public function test_it_handles_provider_errors_without_exposing_the_response(): void
    {
        Http::fake([self::URL => Http::response(['error' => ['message' => 'private provider detail']], 429)]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('Gemini request failed (HTTP 429).');
        app(GeminiClient::class)->generate('Teach.', [['role' => 'user', 'content' => 'Question']], self::SCHEMA);
    }

    public function test_it_refuses_to_call_gemini_without_a_key(): void
    {
        config(['services.gemini.key' => null]);
        Http::fake();
        $this->assertFalse(app(GeminiClient::class)->isConfigured());

        try {
            app(GeminiClient::class)->generate('Teach.', [['role' => 'user', 'content' => 'Question']], self::SCHEMA);
            $this->fail('A missing key should disable live generation.');
        } catch (RuntimeException $exception) {
            $this->assertSame('Gemini is not configured.', $exception->getMessage());
        }

        Http::assertNothingSent();
    }
}
