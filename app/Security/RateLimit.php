<?php
declare(strict_types=1);

namespace App\Security;

use App\Db;

/** No máximo 20 tentativas de PIN por IP em 15 minutos. */
final class RateLimit
{
    public static function hit(string $ip): bool
    {
        Db::exec('DELETE FROM login_attempts WHERE attempted_at < DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 15 MINUTE)');
        $count = (int) (Db::one(
            'SELECT COUNT(*) AS c FROM login_attempts WHERE ip = ? AND attempted_at >= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 15 MINUTE)',
            [$ip]
        )['c'] ?? 0);
        if ($count >= 20) return false;
        Db::exec('INSERT INTO login_attempts (ip) VALUES (?)', [$ip]);
        return true;
    }
}
