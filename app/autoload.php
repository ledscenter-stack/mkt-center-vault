<?php
declare(strict_types=1);

require_once __DIR__ . '/functions.php';

// Autoload PSR-4 simples: App\Foo\Bar → app/Foo/Bar.php
spl_autoload_register(static function (string $class): void {
    if (!str_starts_with($class, 'App\\')) return;
    $file = __DIR__ . '/' . str_replace('\\', '/', substr($class, 4)) . '.php';
    if (is_file($file)) require $file;
});
