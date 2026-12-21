<?php
/** @var string $title @var string $content @var array $session @var array|null $project */
$nonce = \App\Security\Csrf::nonce();
$style = '';
foreach (['primary' => 'accent', 'soft' => 'accent-soft'] as $key => $var) {
    $value = $project['theme'][$key] ?? null;
    if (is_string($value)) $style .= "--$var:$value;";
}
$current = static fn (bool $on): string => $on ? ' aria-current="page"' : '';
?><!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="csrf" content="<?= e(\App\Security\Csrf::token()) ?>">
  <title><?= e($title) ?> · Segurança Web MKTCenter</title>
  <link rel="stylesheet" href="<?= e(asset('/assets/app.css')) ?>">
  <link rel="icon" href="/assets/brand/logo.png">
</head>
<body style="<?= e($style) ?>">
  <header class="topbar">
    <div class="wrap">
      <a class="brand" href="/dashboard"><img src="/assets/brand/logo.png" alt="MKT Center, início" width="40" height="40"></a>
      <?php if (count(\App\Projects::all()) > 1): ?>
      <nav class="nav" aria-label="Projetos">
        <a href="/dashboard"<?= $current($title === 'Início') ?>>Início</a>
        <?php foreach (\App\Projects::all() as $item): ?>
          <a href="/projetos/<?= e($item['slug']) ?>"<?= $current(($project['slug'] ?? '') === $item['slug']) ?>><?= e($item['short']) ?></a>
        <?php endforeach; ?>
      </nav>
      <?php endif; ?>
      <details class="menu">
        <summary aria-label="Menu de <?= e((string) $session['fullName']) ?>"><?= avatar_html((string) $session['username'], (string) $session['fullName']) ?></summary>
        <div class="menu-list">
          <strong><?= e((string) $session['fullName']) ?></strong>
          <?php if ($session['role'] === 'master'): ?>
            <a href="/usuarios"<?= $current($title === 'Pessoas com acesso') ?>>Pessoas com acesso</a>
            <a href="/convites"<?= $current($title === 'Convidar alguém') ?>>Convidar alguém</a>
          <?php endif; ?>
          <a href="/auth/sair">Sair</a>
        </div>
      </details>
    </div>
  </header>
  <main class="wrap page"><?= $content ?></main>
  <script nonce="<?= e($nonce) ?>" src="<?= e(asset('/assets/app.js')) ?>"></script>
</body>
</html>
