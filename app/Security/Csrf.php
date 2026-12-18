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
        $app = rtrim(Config::get('APP_URL'), '/');
        $origin = $request->header('origin');
        if ($origin !== null) {
            if (rtrim($origin, '/') !== $app) throw new HttpException(403, 'Origem recusada');
        } else {
            $referer = $request->header('referer') ?? '';
            $ok = $referer === $app || str_starts_with($referer, $app . '/');
            if (!$ok) throw new HttpException(403, 'Origem recusada');
        }

        $sent = $request->input('_csrf');
        if ($sent === '') $sent = (string) ($request->header('x-csrf-token') ?? '');
        $stored = Session::get('_csrf');
        if (!is_string($stored) || $stored === '' || !hash_equals($stored, $sent)) {
            throw new HttpException(403, 'Sessão expirada. Atualize a página.');
        }
    }
}
