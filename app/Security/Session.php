<?php
declare(strict_types=1);

namespace App\Security;

use App\Config;
use App\Db;

final class Session
{
    private static bool $fake = false;
    /** @var array<string, mixed> */
    private static array $bag = [];

    public static function fake(): void
    {
        self::$fake = true;
        self::$bag = [];
    }

    public static function start(): void
    {
        if (self::$fake || session_status() === PHP_SESSION_ACTIVE) return;
        $dir = Config::optional('SESSION_DIR');
        if ($dir !== '') {
            if (!is_dir($dir)) @mkdir($dir, 0700, true);
            if (is_dir($dir) && is_writable($dir)) {
                session_save_path($dir);
            }
            // Se a pasta da Hostinger não gravar, o PHP usa o caminho padrão.
        }
        $secure = !str_starts_with(Config::optional('APP_URL', 'https://'), 'http://');
        session_name('mcv_session');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'secure' => $secure,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start([
            'use_strict_mode' => true,
            'cookie_httponly' => true,
            'cookie_samesite' => 'Lax',
            'cookie_secure' => $secure,
        ]);
    }

    public static function get(string $key): mixed
    {
        $bag = &self::bag();
        return $bag[$key] ?? null;
    }

    public static function put(string $key, mixed $value): void
    {
        $bag = &self::bag();
        $bag[$key] = $value;
    }

    public static function login(string $userId): void
    {
        // false: na Hostinger, apagar a sessão antiga cedo demais perde o cookie no redirect.
        if (!self::$fake && session_status() === PHP_SESSION_ACTIVE) session_regenerate_id(false);
        $row = Db::one('SELECT session_version FROM users WHERE id = ?', [$userId]);
        self::put('user_id', $userId);
        self::put('session_version', (int) ($row['session_version'] ?? 1));
        if (!self::$fake && session_status() === PHP_SESSION_ACTIVE) session_write_close();
    }

    /** @return array{userId:string,fullName:string,username:?string,email:?string,role:string,organizationId:string,organizationName:string,memberId:string}|null */
    public static function current(): ?array
    {
        $id = self::get('user_id');
        if (!is_string($id) || $id === '') return null;
        $row = Db::one(
            'SELECT u.id, u.full_name, u.username, u.email, u.status AS user_status, u.session_version,
                    m.id AS member_id, m.role, m.status AS member_status, o.id AS organization_id, o.name AS organization_name
             FROM users u
             JOIN organization_members m ON m.user_id = u.id
             JOIN organizations o ON o.id = m.organization_id
             WHERE u.id = ?
             LIMIT 1',
            [$id]
        );
        $version = (int) (self::get('session_version') ?? -1);
        if (
            $row === null
            || $row['user_status'] !== 'active'
            || $row['member_status'] !== 'active'
            || (int) $row['session_version'] !== $version
        ) {
            self::logout();
            return null;
        }
        return [
            'userId' => $row['id'],
            'fullName' => $row['full_name'],
            'username' => $row['username'],
            'email' => $row['email'],
            'role' => $row['role'],
            'organizationId' => $row['organization_id'],
            'organizationName' => $row['organization_name'],
            'memberId' => $row['member_id'],
        ];
    }

    public static function bumpVersion(string $userId): void
    {
        Db::exec('UPDATE users SET session_version = session_version + 1 WHERE id = ?', [$userId]);
    }

    public static function logout(): void
    {
        if (self::$fake) {
            self::$bag = [];
            return;
        }
        self::start();
        $_SESSION = [];
        if (session_status() === PHP_SESSION_ACTIVE) session_destroy();
    }

    /** @return array<string, mixed> */
    private static function &bag(): array
    {
        if (self::$fake) return self::$bag;
        self::start();
        return $_SESSION;
    }
}
