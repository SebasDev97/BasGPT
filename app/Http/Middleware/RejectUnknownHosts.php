<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Config;
use Symfony\Component\HttpFoundation\Response;

/**
 * Rejects requests addressed to any host other than the app's own (APP_URL)
 * or the loopback names. This blocks DNS rebinding: a page on attacker.example
 * that re-points its own name at 127.0.0.1 counts as same-origin in the
 * browser, but its requests still carry "Host: attacker.example".
 *
 * Laravel's TrustHosts middleware is not used because it is switched off in
 * the local environment, which is where this app runs.
 */
class RejectUnknownHosts
{
    /** Names that always reach this machine itself. */
    private const array LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

    /**
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (! in_array($request->getHost(), $this->allowedHosts(), true)) {
            abort(Response::HTTP_BAD_REQUEST, 'Unknown host.');
        }

        return $next($request);
    }

    /**
     * @return list<string>
     */
    private function allowedHosts(): array
    {
        $appHost = parse_url(Config::string('app.url'), PHP_URL_HOST);

        return is_string($appHost)
            ? [strtolower($appHost), ...self::LOOPBACK_HOSTS]
            : self::LOOPBACK_HOSTS;
    }
}
