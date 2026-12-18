<?php
declare(strict_types=1);

namespace App\Security;

use App\Config;

/**
 * Cifra dos segredos do cofre — compatível bit a bit com src/lib/vault-crypto.ts do app original.
 * - AES-256-GCM, nonce aleatório de 96 bits por operação, tag de 128 bits.
 * - Chaves FORA do banco: VAULT_KEYS="1:<base64 32 bytes>,2:<...>"; cifra com a de maior id.
 * - Formato "v1.<id da chave>.<nonce>.<cifra+tag>" (base64url sem padding).
 * - AAD = "mcv:v1|<organização>|<credencial>|<campo>": cifra copiada para outro registro é recusada.
 */
final class VaultCrypto
{
    private const FORMAT = 'v1';
    private const FIELDS = ['secret', 'recovery', 'notes'];

    public static function encrypt(string $plain, string $orgId, string $credId, string $field): string
    {
        [$current, $keys] = self::keyring();
        $nonce = random_bytes(12);
        $tag = '';
        $cipher = openssl_encrypt($plain, 'aes-256-gcm', $keys[$current], OPENSSL_RAW_DATA, $nonce, $tag, self::aad($orgId, $credId, $field), 16);
        if ($cipher === false) throw new VaultException('falha ao cifrar');
        return implode('.', [self::FORMAT, $current, self::b64u($nonce), self::b64u($cipher . $tag)]);
    }

    public static function decrypt(string $token, string $orgId, string $credId, string $field): string
    {
        $parts = explode('.', $token);
        if (count($parts) !== 4 || $parts[0] !== self::FORMAT || !ctype_digit($parts[1])) {
            throw new VaultException('formato de cifra desconhecido');
        }
        [, $keyId, $nonceB64, $bodyB64] = $parts;
        [, $keys] = self::keyring();
        $key = $keys[(int) $keyId] ?? null;
        if ($key === null) throw new VaultException('chave do cofre indisponível');
        $nonce = self::unb64u($nonceB64);
        $body = self::unb64u($bodyB64);
        if (strlen($nonce) !== 12 || strlen($body) < 16) throw new VaultException('formato de cifra desconhecido');
        $plain = openssl_decrypt(substr($body, 0, -16), 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $nonce, substr($body, -16), self::aad($orgId, $credId, $field));
        if ($plain === false) throw new VaultException('cifra inválida ou adulterada');
        return $plain;
    }

    /** Id da chave usada por um texto cifrado (para saber o que recifrar numa rotação). */
    public static function keyIdOf(string $token): int
    {
        return (int) (explode('.', $token)[1] ?? 0);
    }

    public static function currentKeyId(): int
    {
        return self::keyring()[0];
    }

    /** @return array{int, array<int, string>} */
    private static function keyring(): array
    {
        $raw = Config::optional('VAULT_KEYS');
        if ($raw === '') throw new VaultException('VAULT_KEYS ausente');
        $keys = [];
        foreach (explode(',', $raw) as $part) {
            $pieces = explode(':', trim($part), 2);
            $id = $pieces[0] ?? '';
            $key = base64_decode($pieces[1] ?? '', true);
            if (!ctype_digit($id) || $key === false || strlen($key) !== 32) throw new VaultException('VAULT_KEYS malformado');
            $keys[(int) $id] = $key;
        }
        return [max(array_keys($keys)), $keys];
    }

    private static function aad(string $orgId, string $credId, string $field): string
    {
        if (!in_array($field, self::FIELDS, true)) throw new VaultException('campo inválido');
        return 'mcv:' . self::FORMAT . "|$orgId|$credId|$field";
    }

    private static function b64u(string $bin): string
    {
        return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
    }

    private static function unb64u(string $text): string
    {
        $bin = base64_decode(strtr($text, '-_', '+/'), true);
        if ($bin === false) throw new VaultException('formato de cifra desconhecido');
        return $bin;
    }
}
