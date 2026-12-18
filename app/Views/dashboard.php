<?php /** @var list<array<string, mixed>> $cards */ ?>
<p class="lead">Cofre dos clientes da MKT Center. Escolha um projeto.</p>
<div class="grid">
  <?php foreach ($cards as $card): ?>
    <?php if (empty($card['allowed'])) continue; ?>
    <a class="card" href="/projetos/<?= e((string) $card['slug']) ?>">
      <?php if (!empty($card['logo'])): ?><img src="<?= e((string) $card['logo']) ?>" alt=""><?php endif; ?>
      <strong><?= e((string) $card['title']) ?></strong>
      <span><?= e((string) $card['subtitle']) ?></span>
      <small><?= (int) $card['credentials'] ?> acesso(s)</small>
    </a>
  <?php endforeach; ?>
</div>
<p class="note">Não troque senhas sem avisar o gestor de redes, Edigar.</p>
