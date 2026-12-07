<?php

namespace App\Chat\Ollama;

use App\Chat\ModelCatalog;
use App\Chat\ModelServerUnavailable;
use Illuminate\Http\Client\Factory as HttpFactory;
use Throwable;

/**
 * Lists the models an Ollama server has pulled (its /api/tags endpoint).
 */
final class OllamaModelCatalog implements ModelCatalog
{
    public function __construct(
        private readonly HttpFactory $http,
        private readonly string $baseUrl,
        private readonly int $connectTimeout,
        private readonly int $timeout,
    ) {}

    /**
     * @return list<string>
     */
    public function models(): array
    {
        try {
            $models = $this->http
                ->connectTimeout($this->connectTimeout)
                ->timeout($this->timeout)
                ->get($this->baseUrl.'/api/tags')
                ->throw()
                ->json('models');
        } catch (Throwable $e) {
            throw new ModelServerUnavailable('Could not list the models on the model server.', previous: $e);
        }

        if (! is_array($models)) {
            throw new ModelServerUnavailable('The model server sent an invalid model list.');
        }

        $names = array_values(array_filter(
            array_map(fn (mixed $model): mixed => is_array($model) ? ($model['name'] ?? null) : null, $models),
            is_string(...),
        ));
        sort($names);

        return $names;
    }
}
