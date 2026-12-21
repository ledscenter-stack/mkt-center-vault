<?php /** @var string $title @var string $content */ ?><!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= e($title) ?> · Segurança Web MKTCenter</title>
  <link rel="stylesheet" href="<?= e(asset('/assets/app.css')) ?>">
  <link rel="icon" href="/assets/brand/logo.png">
</head>
<body class="auth">
  <main>
    <img class="auth-logo" src="/assets/brand/logo.png" alt="MKT Center" width="64" height="64">
    <?= $content ?>
  </main>
</body>
</html>
