<?php
/** @var string $title @var string $content */
$nonce = \App\Security\Csrf::nonce();
?><!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= e($title) ?> · Segurança Web MKTCenter</title>
  <link rel="stylesheet" href="/assets/app.css">
  <link rel="icon" href="/assets/brand/logo.png">
</head>
<body class="auth-body">
  <main class="auth-card">
    <img class="brand" src="/assets/brand/logo.png" alt="MKT Center">
    <?= $content ?>
  </main>
</body>
</html>
