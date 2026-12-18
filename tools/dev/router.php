<?php
declare(strict_types=1);

// Roteador do servidor embutido do PHP (php -S) que imita o .htaccess de produção.
$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));
$root = dirname(__DIR__, 2);

$private = '#^/(app|database|tools|tests|docs|storage|sessions|private|\.git|\.superpowers)(/|$)#';
if (preg_match($private, $path) || preg_match('#(^|/)\.#', $path)
    || preg_match('#\.(md|sql|json|lock|ps1|sh|log|ini|bak|dist|example)$#', $path)
    || (str_ends_with($path, '.php') && $path !== '/index.php')) {
    http_response_code(404);
    echo 'Not Found';
    return true;
}

if (str_starts_with($path, '/assets/')) {
    $file = realpath($root . $path);
    if ($file && str_starts_with($file, realpath($root . '/assets')) && is_file($file)) {
        return false; // o servidor embutido entrega o arquivo
    }
    http_response_code(404);
    return true;
}

$_SERVER['SCRIPT_NAME'] = '/index.php';
require $root . '/index.php';
return true;
