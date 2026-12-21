<?php
/** @var string $title @var string $content @var array $session @var array|null $project */
$nonce = \App\Security\Csrf::nonce();
$projects = \App\Projects::all();
// Com um projeto só, as seções dele são a navegação do aplicativo em todas as telas.
$home = $project ?? (count($projects) === 1 ? $projects[0] : null);
$tab = null;
if ($project !== null) {
    $tab = is_string($_GET['aba'] ?? null) && in_array($_GET['aba'], $project['tabs'], true) ? $_GET['aba'] : $project['tabs'][0];
}
$current = static fn (bool $on): string => $on ? ' aria-current="page"' : '';
?><!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <?= app_head() ?>

  <meta name="csrf" content="<?= e(\App\Security\Csrf::token()) ?>">
  <title><?= e($title) ?> · Cofre MKT Center</title>
</head>
<body class="app">
  <header class="topbar">
    <div class="wrap">
      <a class="brand" href="/dashboard"><img class="wordmark" src="/assets/brand/logo-escuro.webp" alt="MKT Center, início" width="201" height="32"></a>
      <details class="menu">
        <summary aria-label="Menu de <?= e((string) $session['fullName']) ?>"><?= avatar_html((string) $session['username'], (string) $session['fullName']) ?></summary>
        <div class="menu-list">
          <strong><?= e((string) $session['fullName']) ?></strong>
          <?php if (count($projects) > 1): ?><a href="/dashboard">Projetos</a><?php endif; ?>
          <?php if ($session['role'] === 'master'): ?>
            <a href="/usuarios"<?= $current($title === 'Pessoas com acesso') ?>>Pessoas com acesso</a>
            <a href="/convites"<?= $current($title === 'Convidar alguém') ?>>Convidar alguém</a>
          <?php endif; ?>
          <a href="/auth/sair">Sair</a>
        </div>
      </details>
    </div>
  </header>
  <?php if ($home !== null): ?>
  <nav class="tabbar" aria-label="Seções">
    <?php foreach ($home['tabs'] as $name): ?>
      <a href="/projetos/<?= e($home['slug']) ?>?aba=<?= e($name) ?>"<?= $current($tab === $name) ?>><?= icon($name) ?><span><?= e(\App\Projects::tabLabel($name)) ?></span></a>
    <?php endforeach; ?>
  </nav>
  <?php endif; ?>
  <main class="wrap page"><?= $content ?></main>
  <script nonce="<?= e($nonce) ?>" src="<?= e(asset('/assets/app.js')) ?>"></script>
</body>
</html>
