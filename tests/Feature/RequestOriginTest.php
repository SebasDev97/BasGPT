<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Other websites must not be able to use the API through the user's browser
 * (see RejectCrossSiteRequests, RejectUnknownHosts and config/cors.php).
 */
class RequestOriginTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['app.url' => 'http://localhost:8000']);
        Http::fake(['*' => Http::response(['models' => [['name' => 'llama3:latest']]])]);
    }

    /**
     * @return array<string, array{string}>
     */
    public static function crossSiteFetchSites(): array
    {
        return [
            'another website' => ['cross-site'],
            'another app on localhost' => ['same-site'],
        ];
    }

    #[DataProvider('crossSiteFetchSites')]
    public function test_it_rejects_api_requests_from_other_sites(string $fetchSite): void
    {
        $this->getJson(route('models'), ['Sec-Fetch-Site' => $fetchSite])->assertForbidden();
    }

    /**
     * @return array<string, array{string}>
     */
    public static function ownFetchSites(): array
    {
        return [
            'the app itself' => ['same-origin'],
            'the address bar' => ['none'],
        ];
    }

    #[DataProvider('ownFetchSites')]
    public function test_it_allows_api_requests_from_the_app_itself(string $fetchSite): void
    {
        $this->getJson(route('models'), ['Sec-Fetch-Site' => $fetchSite])->assertOk();
    }

    public function test_it_allows_api_requests_without_browser_headers(): void
    {
        $this->getJson(route('models'))->assertOk();
    }

    public function test_it_rejects_a_foreign_origin_when_the_browser_sends_no_fetch_metadata(): void
    {
        $this->getJson(route('models'), ['Origin' => 'https://evil.example'])->assertForbidden();
    }

    public function test_it_allows_its_own_origin_when_the_browser_sends_no_fetch_metadata(): void
    {
        $this->getJson(route('models'), ['Origin' => 'http://localhost:8000'])->assertOk();
    }

    public function test_a_cross_site_form_post_changes_nothing(): void
    {
        $this->post(route('conversations.store'), [], [
            'Sec-Fetch-Site' => 'cross-site',
            'Origin' => 'https://evil.example',
            'Content-Type' => 'application/x-www-form-urlencoded',
        ])->assertForbidden();

        $this->assertDatabaseCount('conversations', 0);
    }

    public function test_cors_does_not_let_other_origins_read_or_delete(): void
    {
        $response = $this->call('OPTIONS', route('conversations.index'), server: [
            'HTTP_ORIGIN' => 'https://evil.example',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'DELETE',
        ]);

        $response->assertHeaderMissing('Access-Control-Allow-Origin');
    }

    /**
     * @return array<string, array{string}>
     */
    public static function knownHosts(): array
    {
        return [
            'APP_URL host' => ['http://localhost:8000'],
            'IPv4 loopback' => ['http://127.0.0.1:8000'],
            'IPv6 loopback' => ['http://[::1]:8000'],
        ];
    }

    #[DataProvider('knownHosts')]
    public function test_it_accepts_its_own_and_loopback_hosts(string $baseUrl): void
    {
        $this->getJson($baseUrl.'/api/models')->assertOk();
    }

    public function test_it_rejects_a_rebound_host_name(): void
    {
        $this->getJson('http://attacker.example:8000/api/models')->assertBadRequest();
    }

    public function test_it_rejects_a_rebound_host_name_on_the_page_too(): void
    {
        $this->get('http://attacker.example:8000/')->assertBadRequest();
    }
}
