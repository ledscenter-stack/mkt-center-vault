<?php
declare(strict_types=1);

final class AssertionFailed extends RuntimeException {}

function assert_same(mixed $expected, mixed $actual, string $msg = ''): void
{
    if ($expected !== $actual) {
        throw new AssertionFailed(($msg ? "$msg: " : '') . 'esperado ' . var_export($expected, true) . ', obtido ' . var_export($actual, true));
    }
}

function assert_true(mixed $cond, string $msg = 'esperado verdadeiro'): void
{
    if ($cond !== true) throw new AssertionFailed($msg);
}

function assert_false(mixed $cond, string $msg = 'esperado falso'): void
{
    if ($cond !== false) throw new AssertionFailed($msg);
}

function assert_contains(string $needle, string $haystack, string $msg = ''): void
{
    if (!str_contains($haystack, $needle)) {
        throw new AssertionFailed(($msg ? "$msg: " : '') . "não contém " . var_export($needle, true));
    }
}

/** @param class-string<Throwable> $class */
function assert_throws(string $class, callable $fn, ?string $messageContains = null): Throwable
{
    try {
        $fn();
    } catch (Throwable $e) {
        if (!$e instanceof $class) {
            throw new AssertionFailed("esperada $class, lançada " . get_class($e) . ': ' . $e->getMessage());
        }
        if ($messageContains !== null && !str_contains($e->getMessage(), $messageContains)) {
            throw new AssertionFailed("mensagem sem " . var_export($messageContains, true) . ': ' . $e->getMessage());
        }
        return $e;
    }
    throw new AssertionFailed("esperada $class, nada lançado");
}

/** Banco de testes (mcv_test) recriado a partir das migrações. */
final class TestDb
{
    private static ?array $base = null;

    /** Configuração local + DB_NAME=mcv_test. */
    public static function config(): array
    {
        if (self::$base === null) {
            $path = getenv('CONFIG_PATH') ?: dirname(__DIR__, 2) . '/config.local.php';
            self::$base = require $path;
        }
        return ['DB_NAME' => 'mcv_test'] + self::$base;
    }

    public static function fresh(): void
    {
        \App\Config::set(self::config());
        \App\Db::reset();
        $pdo = \App\Db::pdo();
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
        foreach ($pdo->query("SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE()")->fetchAll(PDO::FETCH_COLUMN) as $t) {
            $pdo->exec("DROP TABLE IF EXISTS `$t`");
        }
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
        \App\Migrator::run(dirname(__DIR__) . '/database/migrations');
    }
}

/** Estado global reiniciado entre testes. */
final class TestSupport
{
    /** @var list<callable> */
    public static array $after = [];

    public static function beforeEach(): void
    {
        \App\Config::reset();
        if (class_exists(\App\Db::class)) \App\Db::reset();
    }

    public static function afterEach(): void
    {
        foreach (array_reverse(self::$after) as $fn) $fn();
        self::$after = [];
    }

    public static function tempDir(): string
    {
        $dir = sys_get_temp_dir() . '/mcv-test-' . bin2hex(random_bytes(6));
        mkdir($dir, 0777, true);
        self::$after[] = static fn () => self::rmrf($dir);
        return $dir;
    }

    public static function rmrf(string $path): void
    {
        if (is_dir($path)) {
            foreach (scandir($path) as $f) {
                if ($f !== '.' && $f !== '..') self::rmrf("$path/$f");
            }
            rmdir($path);
        } elseif (file_exists($path)) {
            unlink($path);
        }
    }
}
