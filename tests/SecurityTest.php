<?php
declare(strict_types=1);

use App\Config;
use App\Http\HttpException;
use App\Http\Request;
use App\Http\Response;
use App\Security\Csrf;
use App\Security\Headers;
use App\Security\RateLimit;
use App\Security\Session;

function test_headers_present(): void
{
    Config::set(['APP_URL' => 'https://seguranca.mktcenter.com.br']);
    $r = Response::html('x');
    Headers::apply($r, 'NONCE123');
    foreach (['Strict-Transport-Security', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'X-Robots-Tag', 'Cross-Origin-Opener-Policy', 'Permissions-Policy'] as $h) {
        assert_true(isset($r->headers[$h]), "faltou $h");
    }
    assert_same('DENY', $r->headers['X-Frame-Options']);
    $csp = $r->headers['Content-Security-Policy'];
    assert_contains("script-src 'self' 'nonce-NONCE123' 'strict-dynamic'", $csp);
    assert_contains("frame-ancestors 'none'", $csp);
    assert_contains("object-src 'none'", $csp);
    assert_contains('upgrade-insecure-requests', $csp);
    assert_false(str_contains($csp, 'supabase'), 'CSP não deve citar Supabase');
}

function test_no_upgrade_insecure_on_local_http(): void
{
    Config::set(['APP_URL' => 'http://127.0.0.1:8080']);
    $r = Response::html('x');
    Headers::apply($r, 'N');
    assert_false(str_contains($r->headers['Content-Security-Policy'], 'upgrade-insecure-requests'));
}

function test_csrf_rejects_missing_and_wrong_origin(): void
{
    Config::set(['APP_URL' => 'https://seguranca.mktcenter.com.br']);
    Session::fake();
    $token = Csrf::token();
    $ok = Request::fake('POST', '/x', ['_csrf' => $token], ['Origin' => 'https://seguranca.mktcenter.com.br']);
    Csrf::check($ok); // não lança

    assert_throws(HttpException::class, fn () => Csrf::check(Request::fake('POST', '/x', [], ['Origin' => 'https://seguranca.mktcenter.com.br'])));
    assert_throws(HttpException::class, fn () => Csrf::check(Request::fake('POST', '/x', ['_csrf' => 'errado'], ['Origin' => 'https://seguranca.mktcenter.com.br'])));
    assert_throws(HttpException::class, fn () => Csrf::check(Request::fake('POST', '/x', ['_csrf' => $token], ['Origin' => 'https://evil.example'])));
    assert_throws(HttpException::class, fn () => Csrf::check(Request::fake('POST', '/x', ['_csrf' => $token])));
}

function test_csrf_accepts_header_token_and_referer(): void
{
    Config::set(['APP_URL' => 'https://seguranca.mktcenter.com.br']);
    Session::fake();
    $token = Csrf::token();
    Csrf::check(Request::fake('POST', '/x', [], ['X-CSRF-Token' => $token, 'Referer' => 'https://seguranca.mktcenter.com.br/dashboard']));
    assert_true(true);
}

function test_csrf_accepts_matching_host_without_origin(): void
{
    Config::set(['APP_URL' => 'https://seguranca.mktcenter.com.br']);
    Session::fake();
    $token = Csrf::token();
    Csrf::check(Request::fake('POST', '/x', ['_csrf' => $token], ['Host' => 'seguranca.mktcenter.com.br']));
    assert_true(true);
}

function test_escape(): void
{
    assert_same('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &#039;', e('<script>alert("x")</script> \''));
    assert_same('', e(null));
}

function test_rate_limit_blocks_21st(): void
{
    TestDb::fresh();
    for ($i = 0; $i < 20; $i++) assert_true(RateLimit::hit('10.0.0.1'), "tentativa $i");
    assert_false(RateLimit::hit('10.0.0.1'));
    assert_true(RateLimit::hit('10.0.0.2'), 'outro IP não é afetado');
}

/** Com no-referrer o navegador envia "Origin: null" no POST e o login cai em "Origem recusada". */
function test_referrer_policy_keeps_origin_on_same_site_posts(): void
{
    Config::set(['APP_URL' => 'https://seguranca.mktcenter.com.br']);
    $r = Response::html('x');
    Headers::apply($r, 'N');
    assert_same('same-origin', $r->headers['Referrer-Policy']);
}
