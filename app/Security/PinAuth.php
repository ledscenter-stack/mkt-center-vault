<?php
declare(strict_types=1);

namespace App\Security;

use App\Audit;
use App\Db;
use App\Http\Request;
use DateTimeImmutable;
use DateTimeZone;

final class PinAuth
{
    public const GENERIC = 'Usuário ou PIN incorretos.';

    /** @return array{user:array<string,mixed>,member:array<string,mixed>,pin:array<string,mixed>}|null */
    public static function account(string $username): ?array
    {
        $user = Db::one(
            "SELECT id, full_name, username, status FROM users WHERE username = ? AND status = 'active'",
            [$username]
        );
        if ($user === null) return null;
        $member = Db::one(
            "SELECT id, organization_id, role, status FROM organization_members WHERE user_id = ? AND status = 'active' LIMIT 1",
            [$user['id']]
        );
        $pin = Db::one('SELECT * FROM auth_pins WHERE user_id = ?', [$user['id']]);
        if ($member === null || $pin === null) return null;
        return ['user' => $user, 'member' => $member, 'pin' => $pin];
    }

    /** @param array{user:array<string,mixed>,member:array<string,mixed>,pin:array<string,mixed>} $account */
    public static function check(array $account, string $pin, Request $request): ?string
    {
        $stored = $account['pin']['pin_hash'];
        if (!is_string($stored) || $stored === '') return self::GENERIC;

        $locked = self::lockedUntil($account['pin']['locked_until'] ?? null);
        if ($locked !== null && PinCrypto::isLocked($locked)) return self::lockMessage($locked);

        if (!PinCrypto::verify($pin, $stored, 'pin')) {
            $next = PinCrypto::nextLock(
                (int) $account['pin']['failed_attempts'],
                (int) $account['pin']['lock_count']
            );
            Db::exec(
                'UPDATE auth_pins SET failed_attempts = ?, lock_count = ?, locked_until = ? WHERE user_id = ?',
                [
                    $next['failed'],
                    $next['lockCount'],
                    $next['lockedUntil']?->format('Y-m-d H:i:s.u'),
                    $account['user']['id'],
                ]
            );
            Audit::log(
                'auth.login_failed',
                $account['user']['id'],
                $account['member']['organization_id'],
                null,
                null,
                ['reason' => 'wrong_pin', 'locked' => $next['lockedUntil'] !== null],
                $request->ip(),
                $request->userAgent()
            );
            return $next['lockedUntil'] ? self::lockMessage($next['lockedUntil']) : self::GENERIC;
        }

        if ((int) $account['pin']['failed_attempts'] > 0 || $account['pin']['locked_until']) {
            Db::exec(
                'UPDATE auth_pins SET failed_attempts = 0, lock_count = 0, locked_until = NULL WHERE user_id = ?',
                [$account['user']['id']]
            );
        }
        return null;
    }

    public static function lockMessage(DateTimeImmutable $until): string
    {
        $minutes = max(1, (int) ceil(($until->getTimestamp() - time()) / 60));
        return "Muitas tentativas erradas. Tente novamente em {$minutes} minuto(s) ou peça a um administrador um novo código de ativação.";
    }

    private static function lockedUntil(mixed $value): ?DateTimeImmutable
    {
        if (!is_string($value) || $value === '') return null;
        $dt = DateTimeImmutable::createFromFormat('Y-m-d H:i:s.u', $value, new DateTimeZone('UTC'))
            ?: new DateTimeImmutable($value, new DateTimeZone('UTC'));
        return $dt;
    }
}
