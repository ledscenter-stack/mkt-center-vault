<?php
declare(strict_types=1);

/**
 * Executor de testes mínimo, sem dependências.
 * Uso: php tests/run.php [filtro]   (filtro = parte do nome do arquivo ou do teste)
 */

require __DIR__ . '/../app/autoload.php';
require __DIR__ . '/support.php';

$filter = $argv[1] ?? '';
$files = glob(__DIR__ . '/*Test.php');
sort($files);

$passed = 0;
$failed = [];
foreach ($files as $file) {
    $before = get_defined_functions()['user'];
    require_once $file;
    $tests = array_diff(get_defined_functions()['user'], $before);
    foreach ($tests as $fn) {
        if (!str_starts_with($fn, 'test_')) continue;
        $label = basename($file, '.php') . '::' . $fn;
        if ($filter !== '' && stripos($label, $filter) === false) continue;
        try {
            TestSupport::beforeEach();
            $fn();
            $passed++;
            echo '.';
        } catch (Throwable $e) {
            $failed[] = [$label, $e];
            echo 'F';
        } finally {
            TestSupport::afterEach();
        }
    }
}

echo "\n\n";
foreach ($failed as [$label, $e]) {
    echo "FAIL {$label}\n  " . get_class($e) . ': ' . $e->getMessage() . "\n  em " . $e->getFile() . ':' . $e->getLine() . "\n\n";
}
$total = $passed + count($failed);
echo ($failed ? 'FALHOU' : 'OK') . " — {$passed}/{$total} testes passaram\n";
exit($failed ? 1 : 0);
