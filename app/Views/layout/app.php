<?php
/** @var string $title @var string $content @var array $session @var array|null $project */
$nonce = \App\Security\Csrf::nonce();
$theme = $project['theme'] ?? [
    'primary' => '#1E5FD8', 'primaryForeground' => '#FFFFFF', 'soft' => '#E8F0FD',
    'softForeground' => '#123C9C', 'sidebar' => '#0B2A6F', 'sidebarAccent' => '#163A8A',
    'sidebarBorder' => '#1A3F8F', 'sidebarMuted' => '#9DB4E6', 'highlight' => '#FFC928',
];
$style = '';
foreach ($theme as $key => $value) {
    if (!is_string($value)) continue;
    $var = strtolower(preg_replace('/[A-Z]/', '-$0', $key) ?? $key);
    $style .= '--' . $var . ':' . $value . ';';
}
?><!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= e($title) ?> · Segurança Web MKTCenter</title>
  <link rel="stylesheet" href="/assets/app.css">
  <link rel="icon" href="/assets/brand/logo.png">
</head>
<body style="<?= e($style) ?>">
  <div class="shell">
    <aside class="sidebar">
      <a class="side-brand" href="/dashboard"><img src="/assets/brand/logo.png" alt="MKT Center"></a>
      <nav>
        <p class="nav-label">Início</p>
        <a class="<?= $title === 'Início' ? 'active' : '' ?>" href="/dashboard">Início</a>
        <p class="nav-label">Projetos</p>
        <?php foreach (\App\Projects::all() as $item): ?>
          <a class="<?= ($project['slug'] ?? '') === $item['slug'] ? 'active' : '' ?>" href="/projetos/<?= e($item['slug']) ?>"><?= e($item['short']) ?></a>
        <?php endforeach; ?>
        <?php if ($session['role'] === 'master'): ?>
          <p class="nav-label">Administração</p>
          <a class="<?= $title === 'Pessoas com acesso' ? 'active' : '' ?>" href="/usuarios">Pessoas com acesso</a>
          <a class="<?= $title === 'Convidar alguém' ? 'active' : '' ?>" href="/convites">Convidar alguém</a>
        <?php endif; ?>
      </nav>
    </aside>
    <div class="main">
      <header class="topbar">
        <h1><?= e($title) ?></h1>
        <div class="who">
          <?= avatar_html((string) $session['username'], (string) $session['fullName'], $session['role'] === 'master') ?>
          <span><?= e((string) $session['fullName']) ?></span>
          <a class="text" href="/auth/sair">Sair</a>
        </div>
      </header>
      <div class="page"><?= $content ?></div>
    </div>
  </div>
  <nav class="bottom">
    <a href="/dashboard">Início</a>
    <?php foreach (\App\Projects::all() as $item): ?>
      <a href="/projetos/<?= e($item['slug']) ?>"><?= e($item['short']) ?></a>
    <?php endforeach; ?>
  </nav>
  <script nonce="<?= e($nonce) ?>" src="/assets/app.js"></script>
</body>
</html>
