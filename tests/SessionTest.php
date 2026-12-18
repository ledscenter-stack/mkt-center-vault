<?php
declare(strict_types=1);

use App\Db;
use App\Security\Session;

/** Cria organização + usuário + filiação. @return array{org:string,user:string,member:string} */
function seed_member(string $role = 'master', string $username = 'ana', string $orgName = 'MKT Teste'): array
{
    $org = Db::one('SELECT id FROM organizations LIMIT 1')['id'] ?? null;
    if ($org === null) {
        $org = Db::uuid();
        Db::exec('INSERT INTO organizations (id, name) VALUES (?, ?)', [$org, $orgName]);
    }
    $user = Db::uuid();
    Db::exec('INSERT INTO users (id, full_name, username) VALUES (?, ?, ?)', [$user, ucfirst($username), $username]);
    $member = Db::uuid();
    Db::exec('INSERT INTO organization_members (id, organization_id, user_id, role) VALUES (?, ?, ?, ?)', [$member, $org, $user, $role]);
    Db::exec('INSERT INTO auth_pins (user_id) VALUES (?)', [$user]);
    return ['org' => $org, 'user' => $user, 'member' => $member];
}

function test_session_current_after_login(): void
{
    TestDb::fresh();
    $m = seed_member('master', 'ana');
    Session::fake();
    Session::login($m['user']);
    $s = Session::current();
    assert_same($m['user'], $s['userId']);
    assert_same('master', $s['role']);
    assert_same('Ana', $s['fullName']);
    assert_same('ana', $s['username']);
    assert_same($m['org'], $s['organizationId']);
    assert_same('MKT Teste', $s['organizationName']);
}

function test_session_dropped_when_version_changes(): void
{
    TestDb::fresh();
    $m = seed_member();
    Session::fake();
    Session::login($m['user']);
    Session::bumpVersion($m['user']);
    assert_same(null, Session::current());
    assert_same(null, Session::current(), 'continua fora depois de cair');
}

function test_session_dropped_when_member_inactive(): void
{
    TestDb::fresh();
    $m = seed_member();
    Session::fake();
    Session::login($m['user']);
    Db::exec("UPDATE organization_members SET status = 'inactive' WHERE id = ?", [$m['member']]);
    assert_same(null, Session::current());
}

function test_session_dropped_when_user_inactive(): void
{
    TestDb::fresh();
    $m = seed_member();
    Session::fake();
    Session::login($m['user']);
    Db::exec("UPDATE users SET status = 'inactive' WHERE id = ?", [$m['user']]);
    assert_same(null, Session::current());
}

function test_session_logout(): void
{
    TestDb::fresh();
    $m = seed_member();
    Session::fake();
    Session::login($m['user']);
    Session::logout();
    assert_same(null, Session::current());
}
