<?php /** @var string $title @var string $content */ ?><!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <?= app_head() ?>

  <title><?= e($title) ?> · Cofre MKT Center</title>
</head>
<body class="auth">
  <main>
    <img class="wordmark" src="/assets/brand/logo-escuro.webp" alt="MKT Center" width="201" height="32">
    <?= $content ?>
  </main>
</body>
</html>
