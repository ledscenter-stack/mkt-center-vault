<?php
declare(strict_types=1);

use App\Config;
use App\Security\PinCrypto;

function pc_pepper(): void
{
    Config::set(['AUTH_PEPPER' => str_repeat('p', 48)]);
}

function test_pin_verify_true_false(): void
{
    pc_pepper();
    $hash = PinCrypto::hash('482913', 'pin');
    assert_true(str_starts_with($hash, 'argon2id$'), "prefixo: $hash");
    assert_true(PinCrypto::verify('482913', $hash, 'pin'));
    assert_false(PinCrypto::verify('482914', $hash, 'pin'));
    assert_false(PinCrypto::verify('482913', $hash, 'activation'), 'propósito diferente não pode valer');
    assert_false(PinCrypto::verify('482913', null, 'pin'));
}

function test_pin_hash_depends_on_pepper(): void
{
    pc_pepper();
    $hash = PinCrypto::hash('482913', 'pin');
    Config::set(['AUTH_PEPPER' => str_repeat('q', 48)]);
    assert_false(PinCrypto::verify('482913', $hash, 'pin'));
}

function test_short_pepper_rejected(): void
{
    Config::set(['AUTH_PEPPER' => 'curto']);
    assert_throws(RuntimeException::class, fn () => PinCrypto::hash('482913', 'pin'), 'AUTH_PEPPER');
}

function test_scrypt_hash_is_not_verified(): void
{
    pc_pepper();
    assert_false(PinCrypto::verify('482913', 'scrypt$32768$8$1$c2FsdA$aGFzaA', 'pin'));
}

function test_pin_problem_messages(): void
{
    assert_same('O PIN deve ter exatamente 6 números', PinCrypto::problem('12345'));
    assert_same('O PIN deve ter exatamente 6 números', PinCrypto::problem('12a456'));
    assert_same('Evite repetir o mesmo número', PinCrypto::problem('111111'));
    assert_same('Evite sequências como 123456', PinCrypto::problem('123456'));
    assert_same('Evite sequências como 123456', PinCrypto::problem('654321'));
    assert_same(null, PinCrypto::problem('482913'));
}

function test_activation_code_has_8_digits(): void
{
    assert_true((bool) preg_match('/^\d{8}$/', PinCrypto::activationCode()));
}

function test_next_lock(): void
{
    $now = new DateTimeImmutable('2026-01-01 12:00:00', new DateTimeZone('UTC'));
    $s = PinCrypto::nextLock(3, 0, $now);
    assert_same(['failed' => 4, 'lockCount' => 0, 'lockedUntil' => null], $s);

    $s = PinCrypto::nextLock(4, 0, $now);
    assert_same(0, $s['failed']);
    assert_same(1, $s['lockCount']);
    assert_same('2026-01-01 12:15:00', $s['lockedUntil']->format('Y-m-d H:i:s'));

    $s = PinCrypto::nextLock(4, 1, $now);
    assert_same('2026-01-01 12:30:00', $s['lockedUntil']->format('Y-m-d H:i:s'));

    $s = PinCrypto::nextLock(4, 7, $now);
    assert_same('2026-01-02 12:00:00', $s['lockedUntil']->format('Y-m-d H:i:s'));
}

function test_is_locked(): void
{
    assert_false(PinCrypto::isLocked(null));
    assert_true(PinCrypto::isLocked(new DateTimeImmutable('+5 minutes')));
    assert_false(PinCrypto::isLocked(new DateTimeImmutable('-1 minute')));
}
