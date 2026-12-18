<?php
declare(strict_types=1);

namespace App\Security;

use App\Config;
use App\Http\Response;

/** Os 7 cabeçalhos de next.config.ts mais a CSP com nonce, sem domínio do Supabase. */
final class Headers
{
    public static function apply(Response $response, string $nonce): void
    {
        $local = str_starts_with(Config::optional('APP_URL', 'https://'), 'http://');
        $csp = [
            "default-src 'self'",
            "script-src 'self' 'nonce-{$nonce}' 'strict-dynamic'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' blob: data:",
            "font-src 'self'",
            "connect-src 'self'",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'",
        ];
        if (!$local) $csp[] = 'upgrade-insecure-requests';

        $response->headers += [
            'Strict-Transport-Security' => 'max-age=63072000; includeSubDomains; preload',
            'X-Content-Type-Options' => 'nosniff',
            'X-Frame-Options' => 'DENY',
            'Referrer-Policy' => 'no-referrer',
            'X-Robots-Tag' => 'noindex, nofollow',
            'Cross-Origin-Opener-Policy' => 'same-origin',
            'Permissions-Policy' => 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
            'Content-Security-Policy' => implode('; ', $csp),
        ];
    }
}
