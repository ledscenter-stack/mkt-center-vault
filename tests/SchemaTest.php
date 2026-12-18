<?php
declare(strict_types=1);

use App\Db;

function seed_org(): string
{
    $org = Db::uuid();
    Db::exec('INSERT INTO organizations (id, name) VALUES (?, ?)', [$org, 'MKT Teste']);
    return $org;
}

function test_audit_logs_update_is_rejected(): void
{
    TestDb::fresh();
    Db::exec("INSERT INTO audit_logs (action) VALUES ('auth.login')");
    assert_throws(PDOException::class, fn () => Db::exec("UPDATE audit_logs SET action = 'auth.logout'"), 'somente-inserção');
}

function test_audit_logs_delete_is_rejected(): void
{
    TestDb::fresh();
    Db::exec("INSERT INTO audit_logs (action) VALUES ('auth.login')");
    assert_throws(PDOException::class, fn () => Db::exec('DELETE FROM audit_logs'), 'somente-inserção');
}

function test_audit_action_format_check(): void
{
    TestDb::fresh();
    assert_throws(PDOException::class, fn () => Db::exec("INSERT INTO audit_logs (action) VALUES ('Login')"));
}

function test_member_scope_requires_exactly_one_target(): void
{
    TestDb::fresh();
    $org = seed_org();
    $user = Db::uuid();
    Db::exec("INSERT INTO users (id, full_name, username) VALUES (?, 'Ana', 'ana')", [$user]);
    $member = Db::uuid();
    Db::exec("INSERT INTO organization_members (id, organization_id, user_id, role) VALUES (?, ?, ?, 'viewer')", [$member, $org, $user]);
    assert_throws(PDOException::class, fn () => Db::exec(
        'INSERT INTO member_scopes (id, organization_id, member_id) VALUES (?, ?, ?)', [Db::uuid(), $org, $member]
    ));
}

function test_username_format_check(): void
{
    TestDb::fresh();
    assert_throws(PDOException::class, fn () => Db::exec(
        "INSERT INTO users (id, full_name, username) VALUES (?, 'Ana', 'Ab C')", [Db::uuid()]
    ));
}

function test_credentials_ciphertext_format_check(): void
{
    TestDb::fresh();
    $org = seed_org();
    $client = Db::uuid();
    Db::exec("INSERT INTO clients (id, organization_id, name) VALUES (?, ?, 'Cliente')", [$client, $org]);
    $cat = Db::uuid();
    Db::exec("INSERT INTO credential_categories (id, organization_id, `group`, name) VALUES (?, ?, 'social', 'Instagram')", [$cat, $org]);
    assert_throws(PDOException::class, fn () => Db::exec(
        "INSERT INTO credentials (id, organization_id, client_id, category_id, service_name, secret_ciphertext) VALUES (?, ?, ?, ?, 'X', 'texto-puro')",
        [Db::uuid(), $org, $client, $cat]
    ));
}

function test_client_delete_restricted_by_credentials(): void
{
    TestDb::fresh();
    $org = seed_org();
    $client = Db::uuid();
    Db::exec("INSERT INTO clients (id, organization_id, name) VALUES (?, ?, 'Cliente')", [$client, $org]);
    $cat = Db::uuid();
    Db::exec("INSERT INTO credential_categories (id, organization_id, `group`, name) VALUES (?, ?, 'social', 'Instagram')", [$cat, $org]);
    Db::exec("INSERT INTO credentials (id, organization_id, client_id, category_id, service_name) VALUES (?, ?, ?, ?, 'X')", [Db::uuid(), $org, $client, $cat]);
    assert_throws(PDOException::class, fn () => Db::exec('DELETE FROM clients WHERE id = ?', [$client]));
}
