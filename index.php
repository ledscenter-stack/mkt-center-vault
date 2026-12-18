<?php
declare(strict_types=1);

// Único ponto de entrada do site. Todo o resto do repositório é bloqueado pelo .htaccess.
require __DIR__ . '/app/bootstrap.php';

\App\App::run(__DIR__);
