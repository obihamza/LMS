<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

final class GeminiClient
{
    public function isConfigured(): bool
    {
        return filled(config('services.gemini.key'));
    }

    /** Generate a JSON object while preserving the conversation's user/model roles. */
    public function generate(string $system, array $messages, array $schema): array
    {
        $model = (string) config('services.gemini.model');
        if (! $this->isConfigured() || ! preg_match('/^gemini-[a-zA-Z0-9.-]+$/D', $model)) {
            throw new RuntimeException('Gemini is not configured.');
        }

        $contents = array_map(fn (array $message) => [
            'role' => $message['role'] === 'assistant' ? 'model' : 'user',
            'parts' => [['text' => $message['content']]],
        ], $messages);

        try {
            $response = Http::acceptJson()
                ->withHeaders(['x-goog-api-key' => config('services.gemini.key')])
                ->connectTimeout(10)
                ->timeout(60)
                ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", [
                    'systemInstruction' => ['parts' => [['text' => $system]]],
                    'contents' => $contents,
                    'generationConfig' => [
                        'maxOutputTokens' => 16000,
                        'responseMimeType' => 'application/json',
                        'responseJsonSchema' => $schema,
                    ],
                ]);
        } catch (ConnectionException) {
            throw new RuntimeException('Could not connect to Gemini.');
        }

        if (! $response->successful()) {
            // Never include credentials, request text or upstream response bodies in logs.
            throw new RuntimeException('Gemini request failed (HTTP '.$response->status().').');
        }

        $candidate = $response->json('candidates.0');
        if (! is_array($candidate) || ($candidate['finishReason'] ?? null) !== 'STOP') {
            throw new RuntimeException('Gemini did not return a complete response.');
        }

        $text = collect($candidate['content']['parts'] ?? [])
            ->reject(fn ($part) => $part['thought'] ?? false)
            ->pluck('text')->filter(fn ($part) => is_string($part))->implode('');
        $decoded = json_decode($text, true);
        if (! is_array($decoded) || ! $this->matchesSchema($decoded, $schema)) {
            throw new RuntimeException('Gemini returned invalid structured data.');
        }

        return $decoded;
    }

    private function matchesSchema(mixed $value, array $schema): bool
    {
        if (isset($schema['enum']) && ! in_array($value, $schema['enum'], true)) {
            return false;
        }

        return match ($schema['type']) {
            'string' => is_string($value),
            'number' => is_int($value) || is_float($value),
            'array' => is_array($value) && array_is_list($value)
                && collect($value)->every(fn ($item) => $this->matchesSchema($item, $schema['items'])),
            'object' => is_array($value) && ! array_is_list($value)
                && collect($schema['required'] ?? [])->every(fn ($key) => array_key_exists($key, $value))
                && collect($value)->every(fn ($item, $key) => isset($schema['properties'][$key])
                    && $this->matchesSchema($item, $schema['properties'][$key])),
            default => false,
        };
    }
}
