<?php
declare(strict_types=1);

// Aplica as migrações pendentes no banco configurado.
// Uso: php tools/db-migrate.php [caminho do config.local.php]
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }

require __DIR__ . '/../app/bootstrap.php';

$config = $argv[1] ?? (getenv('CONFIG_PATH') ?: \App\Config::locate(dirname(__DIR__)));
\App\Config::load($config);
$applied = \App\Migrator::run(dirname(__DIR__) . '/database/migrations');
echo $applied ? 'Aplicadas: ' . implode(', ', $applied) . PHP_EOL : 'Nada a aplicar.' . PHP_EOL;
