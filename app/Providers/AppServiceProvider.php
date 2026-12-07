<?php

namespace App\Providers;

use App\Chat\ChatModel;
use App\Chat\ModelCatalog;
use App\Chat\NdjsonLineReader;
use App\Chat\Ollama\OllamaChatModel;
use App\Chat\Ollama\OllamaModelCatalog;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Contracts\Config\Repository;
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
            $config = $app->make(Repository::class)->get('services.ollama');

            return new OllamaChatModel(
                http: $app->make(HttpFactory::class),
                reader: $app->make(NdjsonLineReader::class),
                baseUrl: rtrim($config['url'], '/'),
                defaultModel: $config['model'],
                contextSize: $config['num_ctx'],
                connectTimeout: $config['connect_timeout'],
                readTimeout: $config['read_timeout'],
            );
        });

        $this->app->bind(ModelCatalog::class, function (Application $app): ModelCatalog {
            $config = $app->make(Repository::class)->get('services.ollama');

            return new OllamaModelCatalog(
                http: $app->make(HttpFactory::class),
                baseUrl: rtrim($config['url'], '/'),
                connectTimeout: $config['connect_timeout'],
                timeout: $config['list_timeout'],
            );
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('chat', fn (Request $request): Limit => Limit::perMinute(config('chat.requests_per_minute'))
            ->by($request->ip()));
    }
}
