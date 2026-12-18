<?php
declare(strict_types=1);

namespace App\Security;

use App\Config;
use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

/**
 * PIN de 6 dígitos com proteção em camadas (equivalente a src/lib/pin-crypto.ts):
 * - "pepper": HMAC-SHA256 com AUTH_PEPPER, segredo que só existe no servidor;
 * - hash Argon2id (sodium) quando disponível; senão bcrypt (Hostinger sem sodium);
 * - bloqueio progressivo após tentativas erradas (nextLock).
 * Hashes "scrypt$" do app antigo não são aceitos (a pessoa recebe redefinição).
 */
final class PinCrypto
{
    public const MAX_ATTEMPTS = 5;
    private const BASE_LOCK_SECONDS = 15 * 60;
    private const MAX_LOCK_SECONDS = 24 * 60 * 60;
    private const PREFIX = 'argon2id$';
    private const BCRYPT_PREFIX = 'bcrypt$';

    public static function hash(string $secret, string $purpose): string
    {
        $peppered = self::peppered($purpose, $secret);
        if (function_exists('sodium_crypto_pwhash_str')) {
            return self::PREFIX . sodium_crypto_pwhash_str(
                $peppered,
                SODIUM_CRYPTO_PWHASH_OPSLIMIT_INTERACTIVE,
                SODIUM_CRYPTO_PWHASH_MEMLIMIT_INTERACTIVE,
            );
        }
        if (defined('PASSWORD_ARGON2ID')) {
            $hash = password_hash($peppered, PASSWORD_ARGON2ID);
            if (is_string($hash) && $hash !== '') return self::PREFIX . $hash;
        }
        $hash = password_hash($peppered, PASSWORD_BCRYPT, ['cost' => 12]);
        if (!is_string($hash) || $hash === '') {
            throw new RuntimeException('Não foi possível gerar o hash do PIN neste servidor');
        }
        return self::BCRYPT_PREFIX . $hash;
    }

    public static function verify(string $secret, ?string $stored, string $purpose): bool
    {
        if ($stored === null || $stored === '') return false;
        $peppered = self::peppered($purpose, $secret);
        if (str_starts_with($stored, self::PREFIX)) {
            $rest = substr($stored, strlen(self::PREFIX));
            if (function_exists('sodium_crypto_pwhash_str_verify') && str_starts_with($rest, '$argon2')) {
                try {
                    if (sodium_crypto_pwhash_str_verify($rest, $peppered)) return true;
                } catch (\Throwable) {
                    // tenta password_verify abaixo (hash gerado com password_hash)
                }
            }
            return password_verify($peppered, $rest);
        }
        if (str_starts_with($stored, self::BCRYPT_PREFIX)) {
            return password_verify($peppered, substr($stored, strlen(self::BCRYPT_PREFIX)));
        }
        return false;
    }

    /** PIN: exatamente 6 números, sem sequências óbvias (000000, 123456, 654321…). */
    public static function problem(string $pin): ?string
    {
        if (!preg_match('/^\d{6}$/', $pin)) return 'O PIN deve ter exatamente 6 números';
        if (preg_match('/^(\d)\1{5}$/', $pin)) return 'Evite repetir o mesmo número';
        $d = array_map('intval', str_split($pin));
        $step = $d[1] - $d[0];
        if (abs($step) === 1) {
            $sequence = true;
            for ($i = 1; $i < 6; $i++) {
                if ($d[$i] - $d[$i - 1] !== $step) { $sequence = false; break; }
            }
            if ($sequence) return 'Evite sequências como 123456';
        }
        return null;
    }

    /** Código de ativação de 8 dígitos (uso único, primeiro acesso). */
    public static function activationCode(): string
    {
        $code = '';
        for ($i = 0; $i < 8; $i++) $code .= (string) random_int(0, 9);
        return $code;
    }

    /**
     * Após MAX_ATTEMPTS erros seguidos, bloqueia: 15 min, 30 min, 1 h… até 24 h.
     * @return array{failed:int, lockCount:int, lockedUntil:?DateTimeImmutable}
     */
    public static function nextLock(int $failed, int $lockCount, ?DateTimeImmutable $now = null): array
    {
        $failed++;
        if ($failed < self::MAX_ATTEMPTS) return ['failed' => $failed, 'lockCount' => $lockCount, 'lockedUntil' => null];
        $now ??= new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $seconds = min(self::BASE_LOCK_SECONDS * (2 ** $lockCount), self::MAX_LOCK_SECONDS);
        return ['failed' => 0, 'lockCount' => $lockCount + 1, 'lockedUntil' => $now->modify("+{$seconds} seconds")];
    }

    public static function isLocked(?DateTimeImmutable $until): bool
    {
        return $until !== null && $until->getTimestamp() > time();
    }

    private static function peppered(string $purpose, string $secret): string
    {
        $pepper = Config::optional('AUTH_PEPPER');
        if (strlen($pepper) < 32) throw new RuntimeException('AUTH_PEPPER ausente ou curto');
        return base64_encode(hash_hmac('sha256', "$purpose:$secret", $pepper, true));
    }
}
