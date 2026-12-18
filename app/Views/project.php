<?php
/** @var array $project @var array $client @var string $tab @var array $session */
/** @var list<array<string, mixed>> $credentials @var list<array<string, mixed>> $media @var list<array<string, mixed>> $categories */
$erro = $_GET['erro'] ?? null;
?>
<p class="muted"><?= e((string) $project['subtitle']) ?></p>
<div class="tabs">
  <?php foreach ($project['tabs'] as $name): ?>
    <a class="<?= $tab === $name ? 'on' : '' ?>" href="/projetos/<?= e((string) $project['slug']) ?>?aba=<?= e($name) ?>"><?= e(\App\Projects::tabLabel($name)) ?></a>
  <?php endforeach; ?>
</div>
<?php if (is_string($erro) && $erro !== ''): ?><p class="alert"><?= e($erro) ?></p><?php endif; ?>
<?php foreach ($project['notes'][$tab] ?? [] as $note): ?>
  <p class="note"><strong><?= e($note['title']) ?>.</strong> <?= e($note['text']) ?></p>
<?php endforeach; ?>

<?php if ($tab === 'midia'): ?>
  <ul class="list">
    <?php foreach ($media as $file): ?>
      <li>
        <a href="/midia/<?= e((string) $file['id']) ?>"><?= e((string) $file['original_name']) ?></a>
        <small><?= number_format(((int) $file['size_bytes']) / 1024, 0, ',', '.') ?> KB</small>
      </li>
    <?php endforeach; ?>
    <?php if ($media === []): ?><li class="muted">Nenhum arquivo ainda.</li><?php endif; ?>
  </ul>
  <?php if ($session['role'] === 'master'): ?>
    <form method="post" action="/midia" enctype="multipart/form-data" class="stack">
      <?= csrf_field() ?>
      <input type="hidden" name="client_id" value="<?= e((string) $client['id']) ?>">
      <input type="hidden" name="slug" value="<?= e((string) $project['slug']) ?>">
      <label>Enviar arquivo <input type="file" name="arquivo" required></label>
      <button type="submit">Enviar</button>
    </form>
  <?php endif; ?>
<?php elseif ($tab === 'info'): ?>
  <div class="card static">
    <strong><?= e((string) $client['name']) ?></strong>
    <span><?= e((string) $project['subtitle']) ?></span>
  </div>
<?php elseif ($credentials !== [] || in_array($tab, ['redes', 'site', 'outros'], true)): ?>
  <ul class="list">
    <?php foreach ($credentials as $item): ?>
      <li class="cred" data-id="<?= e((string) $item['id']) ?>">
        <div>
          <strong><?= e((string) $item['service_name']) ?></strong>
          <small><?= e((string) $item['category_name']) ?><?= $item['username'] ? ' · ' . e((string) $item['username']) : '' ?></small>
        </div>
        <div class="row">
          <?php if ($item['access_url']): ?><a href="<?= e((string) $item['access_url']) ?>" target="_blank" rel="noreferrer">Abrir</a><?php endif; ?>
          <button type="button" data-reveal>Ver senha</button>
          <button type="button" data-copy hidden>Copiar</button>
        </div>
        <p class="secret" hidden></p>
      </li>
    <?php endforeach; ?>
    <?php if ($credentials === []): ?><li class="muted">Nenhum acesso nesta aba.</li><?php endif; ?>
  </ul>
  <?php if ($session['role'] === 'master'): ?>
    <form method="post" action="/credenciais" class="stack">
      <?= csrf_field() ?>
      <input type="hidden" name="client_id" value="<?= e((string) $client['id']) ?>">
      <input type="hidden" name="slug" value="<?= e((string) $project['slug']) ?>">
      <h2>Novo acesso</h2>
      <label>Serviço <input name="service_name" required maxlength="160"></label>
      <label>Categoria
        <select name="category_id" required>
          <?php foreach ($categories as $category): ?>
            <option value="<?= e((string) $category['id']) ?>"><?= e((string) $category['group']) ?> — <?= e((string) $category['name']) ?></option>
          <?php endforeach; ?>
        </select>
      </label>
      <label>Endereço <input name="access_url" type="url"></label>
      <label>Usuário <input name="username"></label>
      <label>E-mail <input name="login_email" type="email"></label>
      <label>Senha <input name="secret" type="password" autocomplete="new-password"></label>
      <label>Observações <textarea name="notes"></textarea></label>
      <button type="submit">Guardar acesso</button>
    </form>
  <?php endif; ?>
<?php endif; ?>
