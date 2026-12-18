<?php
declare(strict_types=1);

namespace App\Security;

use App\Config;
use App\Http\HttpException;
use App\Http\Request;

final class Csrf
{
    public static function nonce(): string
    {
        static $nonce = null;
        return $nonce ??= rtrim(strtr(base64_encode(random_bytes(16)), '+/', '-_'), '=');
    }

    public static function token(): string
    {
        $token = Session::get('_csrf');
        if (!is_string($token) || $token === '') {
            $token = bin2hex(random_bytes(32));
            Session::put('_csrf', $token);
        }
        return $token;
    }

    public static function check(Request $request): void
    {
        if (!self::originOk($request)) {
            throw new HttpException(403, 'Origem recusada');
        }

        $sent = $request->input('_csrf');
        if ($sent === '') $sent = (string) ($request->header('x-csrf-token') ?? '');
        $stored = Session::get('_csrf');
        if (!is_string($stored) || $stored === '' || !hash_equals($stored, $sent)) {
            throw new HttpException(403, 'Sessão expirada. Atualize a página.');
        }
    }

    /** Aceita APP_URL, o Host da própria requisição e a variante www. */
    private static function originOk(Request $request): bool
    {
        $allowed = self::allowedOrigins($request);
        $origin = trim((string) ($request->header('origin') ?? ''));
        if ($origin !== '') {
            return in_array(rtrim($origin, '/'), $allowed, true);
        }
        $referer = (string) ($request->header('referer') ?? '');
        if ($referer === '') return false;
        foreach ($allowed as $base) {
            if ($referer === $base || str_starts_with($referer, $base . '/')) return true;
        }
        return false;
    }

    /** @return list<string> */
    private static function allowedOrigins(Request $request): array
    {
        $bases = [rtrim(Config::get('APP_URL'), '/')];
        $host = trim((string) ($request->header('host') ?? ''));
        if ($host !== '' && !preg_match('/[\s\/\\\\]/', $host)) {
            $https = !str_starts_with(Config::optional('APP_URL', 'https://'), 'http://');
            $bases[] = ($https ? 'https://' : 'http://') . $host;
        }
        $extra = [];
        foreach ($bases as $base) {
            $parts = parse_url($base);
            if (!is_array($parts) || empty($parts['host']) || empty($parts['scheme'])) continue;
            $host = $parts['host'];
            $alt = str_starts_with($host, 'www.') ? substr($host, 4) : 'www.' . $host;
            $port = isset($parts['port']) ? ':' . $parts['port'] : '';
            $extra[] = $parts['scheme'] . '://' . $alt . $port;
        }
        return array_values(array_unique(array_merge($bases, $extra)));
    }
}
