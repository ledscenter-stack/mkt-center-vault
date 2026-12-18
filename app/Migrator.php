<?php
declare(strict_types=1);

namespace App;

/**
 * Aplica database/migrations/NNN_nome.sql em ordem, uma única vez cada.
 * Comandos separados por linhas contendo apenas "-- ;;" (permite triggers com ";").
 */
final class Migrator
{
    /** @return list<string> migrações aplicadas agora */
    public static function run(string $dir): array
    {
        $pdo = Db::pdo();
        $pdo->exec('CREATE TABLE IF NOT EXISTS schema_migrations (
            name VARCHAR(190) PRIMARY KEY,
            applied_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
        $done = array_flip($pdo->query('SELECT name FROM schema_migrations')->fetchAll(\PDO::FETCH_COLUMN));

        $files = glob(rtrim($dir, '/\\') . '/*.sql') ?: [];
        sort($files);
        $applied = [];
        foreach ($files as $file) {
            $name = basename($file);
            if (isset($done[$name])) continue;
            foreach (self::statements((string) file_get_contents($file)) as $sql) {
                $pdo->exec($sql);
            }
            Db::exec('INSERT INTO schema_migrations (name) VALUES (?)', [$name]);
            $applied[] = $name;
        }
        return $applied;
    }

    /** @return list<string> */
    public static function statements(string $sql): array
    {
        $parts = preg_split('/^\s*--\s*;;\s*$/m', $sql) ?: [];
        return array_values(array_filter(array_map('trim', $parts), static fn ($s) => preg_replace('/^\s*--.*$/m', '', $s) !== '' && trim(preg_replace('/^\s*--.*$/m', '', $s)) !== ''));
    }
}
