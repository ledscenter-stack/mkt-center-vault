<?php /** @var list<array<string, mixed>> $people @var array $session */ ?>
<?php if (!empty($_GET['erro'])): ?><p class="alert"><?= e((string) $_GET['erro']) ?></p><?php endif; ?>
<h1>Pessoas com acesso</h1>
<p class="lead">Ao redefinir o PIN, a pessoa cria um novo no próximo acesso.</p>
<ul class="cards">
  <?php foreach ($people as $person): ?>
    <li class="card">
      <div class="line">
      <?= avatar_html((string) $person['username'], (string) $person['full_name'], $person['role'] === 'master') ?>
      <div class="grow">
        <strong><?= e((string) $person['full_name']) ?></strong>
        <small><?= $person['role'] === 'master' ? 'Administrador mestre' : 'Visualizador' ?></small>
      </div>
      <?php if ($person['status'] !== 'active'): ?><span class="tag">Desativado</span><?php elseif (empty($person['pin_hash'])): ?><span class="tag warn">Sem PIN</span><?php endif; ?>
      </div>
      <div class="actions">
      <?php if ($person['id'] !== $session['userId']): ?>
        <form method="post" action="/usuarios/<?= e((string) $person['member_id']) ?>/status">
          <?= csrf_field() ?>
          <input type="hidden" name="status" value="<?= $person['status'] === 'active' ? 'inactive' : 'active' ?>">
          <button class="ghost" type="submit"><?= $person['status'] === 'active' ? 'Desativar' : 'Reativar' ?></button>
        </form>
      <?php endif; ?>
      <form method="post" action="/usuarios/<?= e((string) $person['member_id']) ?>/pin">
        <?= csrf_field() ?>
        <button class="ghost" type="submit">Redefinir PIN</button>
      </form>
      </div>
    </li>
  <?php endforeach; ?>
</ul>
