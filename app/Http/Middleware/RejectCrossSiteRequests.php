<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Rejects API requests that another website made through the user's browser.
 * The API has no login, so without this any open page could read, delete and
 * send chats on http://localhost. That includes plain form posts, which CORS
 * does not stop.
 *
 * Browsers mark each request with Sec-Fetch-Site, which pages cannot forge.
 * Only "same-origin" (the app itself) and "none" (typed in the address bar)
 * pass. When the header is missing (older browsers), a mismatched Origin is
 * rejected instead. Requests from curl and scripts send neither, so they pass.
 */
class RejectCrossSiteRequests
{
    private const array ALLOWED_FETCH_SITES = ['same-origin', 'none'];

    /**
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if ($this->isCrossSite($request)) {
            abort(Response::HTTP_FORBIDDEN, 'Cross-site requests are not allowed.');
        }

        return $next($request);
    }

    private function isCrossSite(Request $request): bool
    {
        $fetchSite = $request->headers->get('Sec-Fetch-Site');

        if ($fetchSite !== null) {
            return ! in_array(strtolower($fetchSite), self::ALLOWED_FETCH_SITES, true);
        }

        $origin = $request->headers->get('Origin');

        return $origin !== null && $origin !== $request->getSchemeAndHttpHost();
    }
}
