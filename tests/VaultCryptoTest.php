<?php
declare(strict_types=1);

use App\Config;
use App\Security\VaultCrypto;
use App\Security\VaultException;

const VC_ORG = '11111111-1111-4111-8111-111111111111';
const VC_CRED = '22222222-2222-4222-8222-222222222222';

function vc_keys(string $keys): void
{
    Config::set(['VAULT_KEYS' => $keys]);
}

function test_decrypts_node_fixture(): void
{
    $fx = json_decode((string) file_get_contents(__DIR__ . '/fixtures/vault-node.json'), true);
    vc_keys($fx['vaultKeys']);
    assert_same($fx['plaintext'], VaultCrypto::decrypt($fx['token'], $fx['organizationId'], $fx['credentialId'], $fx['field']));
}

function test_roundtrip(): void
{
    vc_keys('2:' . base64_encode(random_bytes(32)));
    $token = VaultCrypto::encrypt('minha senha', VC_ORG, VC_CRED, 'secret');
    assert_true((bool) preg_match('/^v1\.2\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/', $token), "formato: $token");
    assert_same('minha senha', VaultCrypto::decrypt($token, VC_ORG, VC_CRED, 'secret'));
}

function test_encrypt_uses_highest_key_id(): void
{
    vc_keys('1:' . base64_encode(random_bytes(32)) . ',3:' . base64_encode(random_bytes(32)));
    assert_same('3', explode('.', VaultCrypto::encrypt('x', VC_ORG, VC_CRED, 'notes'))[1]);
}

function test_aad_mismatch_fails(): void
{
    vc_keys('2:' . base64_encode(random_bytes(32)));
    $token = VaultCrypto::encrypt('minha senha', VC_ORG, VC_CRED, 'secret');
    assert_throws(VaultException::class, fn () => VaultCrypto::decrypt($token, VC_ORG, '33333333-3333-4333-8333-333333333333', 'secret'));
    assert_throws(VaultException::class, fn () => VaultCrypto::decrypt($token, VC_ORG, VC_CRED, 'recovery'));
}

function test_unknown_key_id_throws_vault_exception(): void
{
    vc_keys('1:' . base64_encode(random_bytes(32)));
    $token = VaultCrypto::encrypt('antiga', VC_ORG, VC_CRED, 'secret');
    vc_keys('2:' . base64_encode(random_bytes(32)));
    assert_throws(VaultException::class, fn () => VaultCrypto::decrypt($token, VC_ORG, VC_CRED, 'secret'));
}

function test_tampered_token_throws(): void
{
    vc_keys('2:' . base64_encode(random_bytes(32)));
    $token = VaultCrypto::encrypt('minha senha', VC_ORG, VC_CRED, 'secret');
    $parts = explode('.', $token);
    $parts[3] = strrev($parts[3]);
    assert_throws(VaultException::class, fn () => VaultCrypto::decrypt(implode('.', $parts), VC_ORG, VC_CRED, 'secret'));
    assert_throws(VaultException::class, fn () => VaultCrypto::decrypt('lixo', VC_ORG, VC_CRED, 'secret'));
}

function test_malformed_vault_keys_throws(): void
{
    vc_keys('2:curta');
    assert_throws(VaultException::class, fn () => VaultCrypto::encrypt('x', VC_ORG, VC_CRED, 'secret'));
    vc_keys('a:' . base64_encode(random_bytes(32)));
    assert_throws(VaultException::class, fn () => VaultCrypto::encrypt('x', VC_ORG, VC_CRED, 'secret'));
}

function test_invalid_field_rejected(): void
{
    vc_keys('2:' . base64_encode(random_bytes(32)));
    assert_throws(VaultException::class, fn () => VaultCrypto::encrypt('x', VC_ORG, VC_CRED, 'password'));
}
