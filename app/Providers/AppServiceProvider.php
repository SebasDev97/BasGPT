<?php

namespace App\Providers;

use App\Chat\ChatModel;
use App\Chat\ModelCatalog;
use App\Chat\NdjsonLineReader;
use App\Chat\Ollama\OllamaChatModel;
use App\Chat\Ollama\OllamaModelCatalog;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Config\Repository;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Http\Client\Factory as HttpFactory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(ChatModel::class, function (Application $app): ChatModel {
            $config = $app->make(Repository::class);
            $temperature = $config->get('services.ollama.temperature');

            return new OllamaChatModel(
                http: $app->make(HttpFactory::class),
                reader: $app->make(NdjsonLineReader::class),
                baseUrl: rtrim($config->string('services.ollama.url'), '/'),
                contextSize: $config->integer('services.ollama.num_ctx'),
                temperature: is_float($temperature) ? $temperature : null,
                connectTimeout: $config->integer('services.ollama.connect_timeout'),
                readTimeout: $config->integer('services.ollama.read_timeout'),
            );
        });

        $this->app->bind(ModelCatalog::class, function (Application $app): ModelCatalog {
            $config = $app->make(Repository::class);

            return new OllamaModelCatalog(
                http: $app->make(HttpFactory::class),
                baseUrl: rtrim($config->string('services.ollama.url'), '/'),
                connectTimeout: $config->integer('services.ollama.connect_timeout'),
                timeout: $config->integer('services.ollama.list_timeout'),
            );
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('chat', fn (Request $request): Limit => Limit::perMinute(config()->integer('chat.requests_per_minute'))
            ->by($request->ip()));
    }
}
