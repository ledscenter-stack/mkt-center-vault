<?php
declare(strict_types=1);

use App\Db;

function test_uuid_v4_format(): void
{
    $u = Db::uuid();
    assert_true((bool) preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', $u), "uuid inválido: $u");
    assert_true($u !== Db::uuid(), 'uuids repetidos');
}

function test_tx_rolls_back_on_exception(): void
{
    TestDb::fresh();
    assert_throws(RuntimeException::class, fn () => Db::tx(function () {
        Db::exec('INSERT INTO organizations (id, name) VALUES (?, ?)', [Db::uuid(), 'Some']);
        throw new RuntimeException('falhou');
    }));
    assert_same(0, (int) Db::one('SELECT COUNT(*) AS n FROM organizations')['n']);
}

function test_tx_returns_value_and_commits(): void
{
    TestDb::fresh();
    $id = Db::tx(function () {
        $id = Db::uuid();
        Db::exec('INSERT INTO organizations (id, name) VALUES (?, ?)', [$id, 'Fica']);
        return $id;
    });
    assert_same('Fica', Db::one('SELECT name FROM organizations WHERE id = ?', [$id])['name']);
}

function test_db_uses_utc(): void
{
    TestDb::fresh();
    assert_same('+00:00', Db::one('SELECT @@session.time_zone AS tz')['tz']);
}

function test_migrations_are_recorded_once(): void
{
    TestDb::fresh();
    $before = (int) Db::one('SELECT COUNT(*) AS n FROM schema_migrations')['n'];
    \App\Migrator::run(dirname(__DIR__) . '/database/migrations');
    assert_same($before, (int) Db::one('SELECT COUNT(*) AS n FROM schema_migrations')['n']);
    assert_true($before >= 1);
}
