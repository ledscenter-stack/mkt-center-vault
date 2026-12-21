<?php /** @var list<array<string, mixed>> $cards @var array $session */ ?>
<h1>Olá, <?= e((string) $session['fullName']) ?></h1>
<p class="lead">Escolha um projeto para ver os acessos.</p>
<ul class="rows projects">
  <?php foreach ($cards as $card): ?>
    <?php if (empty($card['allowed'])) continue; $n = (int) $card['credentials']; ?>
    <li>
      <a href="/projetos/<?= e((string) $card['slug']) ?>">
        <?php if (!empty($card['logo'])): ?><img class="project-logo" src="<?= e((string) $card['logo']) ?>" alt="">
        <?php else: ?><span class="project-logo" style="--accent:<?= e((string) $card['theme']['primary']) ?>;--accent-soft:<?= e((string) $card['theme']['soft']) ?>" aria-hidden="true"><?= e(mb_substr((string) $card['short'], 0, 1)) ?></span><?php endif; ?>
        <span class="grow">
          <strong><?= e((string) $card['title']) ?></strong>
          <small><?= e((string) $card['subtitle']) ?></small>
        </span>
        <span class="count"><?= $n === 0 ? 'Sem acessos' : ($n === 1 ? '1 acesso' : $n . ' acessos') ?></span>
      </a>
    </li>
  <?php endforeach; ?>
</ul>
<p class="hint">Não troque senhas sem avisar o gestor de redes, Edigar.</p>
