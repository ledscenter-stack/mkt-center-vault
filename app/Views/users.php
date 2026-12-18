<?php /** @var list<array<string, mixed>> $people @var array $session */ ?>
<?php if (!empty($_GET['erro'])): ?><p class="alert"><?= e((string) $_GET['erro']) ?></p><?php endif; ?>
<ul class="list">
  <?php foreach ($people as $person): ?>
    <li>
      <?= avatar_html((string) $person['username'], (string) $person['full_name'], $person['role'] === 'master') ?>
      <div>
        <strong><?= e((string) $person['full_name']) ?></strong>
        <small>@<?= e((string) $person['username']) ?> · <?= $person['role'] === 'master' ? 'Administrador mestre' : 'Visualizador' ?> · <?= $person['status'] === 'active' ? 'ativo' : 'desativado' ?><?= empty($person['pin_hash']) ? ' · sem PIN' : '' ?></small>
      </div>
      <?php if ($person['id'] !== $session['userId']): ?>
        <form method="post" action="/usuarios/<?= e((string) $person['member_id']) ?>/status">
          <?= csrf_field() ?>
          <input type="hidden" name="status" value="<?= $person['status'] === 'active' ? 'inactive' : 'active' ?>">
          <button type="submit"><?= $person['status'] === 'active' ? 'Desativar' : 'Reativar' ?></button>
        </form>
      <?php endif; ?>
      <form method="post" action="/usuarios/<?= e((string) $person['member_id']) ?>/pin">
        <?= csrf_field() ?>
        <button type="submit">Redefinir PIN</button>
      </form>
    </li>
  <?php endforeach; ?>
</ul>
