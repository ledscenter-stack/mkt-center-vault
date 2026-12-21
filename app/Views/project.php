<?php
/** @var array $project @var array $client @var string $tab @var array $session */
/** @var list<array<string, mixed>> $credentials @var list<array<string, mixed>> $media @var list<array<string, mixed>> $categories */
$erro = $_GET['erro'] ?? null;
?>
<h1><?= e((string) $project['title']) ?></h1>
<p class="lead"><?= e((string) $project['subtitle']) ?></p>
<nav class="tabs" aria-label="Seções do projeto">
  <?php foreach ($project['tabs'] as $name): ?>
    <a<?= $tab === $name ? ' aria-current="page"' : '' ?> href="/projetos/<?= e((string) $project['slug']) ?>?aba=<?= e($name) ?>"><?= e(\App\Projects::tabLabel($name)) ?></a>
  <?php endforeach; ?>
</nav>
<?php if (is_string($erro) && $erro !== ''): ?><p class="alert"><?= e($erro) ?></p><?php endif; ?>
<?php foreach ($project['notes'][$tab] ?? [] as $note): ?>
  <p class="note"><strong><?= e($note['title']) ?></strong><?= e($note['text']) ?></p>
<?php endforeach; ?>

<?php if ($tab === 'midia'): ?>
  <ul class="rows">
    <?php foreach ($media as $file): ?>
      <li>
        <a href="/midia/<?= e((string) $file['id']) ?>"><?= e((string) $file['original_name']) ?></a>
        <small><?= number_format(((int) $file['size_bytes']) / 1024, 0, ',', '.') ?> KB</small>
      </li>
    <?php endforeach; ?>
    <?php if ($media === []): ?><li class="empty">Nenhum arquivo ainda.</li><?php endif; ?>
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
  <dl class="facts">
    <dt>Cliente</dt><dd><?= e((string) $client['name']) ?></dd>
    <dt>O que guardamos</dt><dd><?= e((string) $project['subtitle']) ?></dd>
  </dl>
<?php elseif ($credentials !== [] || in_array($tab, ['redes', 'site', 'outros'], true)): ?>
  <ul class="rows">
    <?php foreach ($credentials as $item): ?>
      <li class="cred" data-id="<?= e((string) $item['id']) ?>">
        <?= service_icon((string) $item['service_name'], (string) $item['category_name']) ?>
        <div class="grow">
          <strong><?= e((string) $item['service_name']) ?></strong>
          <small><?= e((string) ($item['username'] ?: category_label((string) $item['category_group'], (string) $item['category_name']))) ?></small>
          <div class="secret-line">
            <p class="secret" aria-live="polite" hidden></p>
            <button class="quiet" type="button" data-copy hidden>Copiar</button>
          </div>
        </div>
        <div class="actions">
          <?php if ($item['access_url']): ?><a class="quiet" href="<?= e((string) $item['access_url']) ?>" target="_blank" rel="noreferrer">Abrir</a><?php endif; ?>
          <?php if ($item['has_secret']): ?><button class="quiet eye" type="button" data-reveal aria-pressed="false" aria-label="Ver senha" title="Ver senha"><?= eye_icons() ?></button><?php endif; ?>
        </div>
      </li>
    <?php endforeach; ?>
    <?php if ($credentials === []): ?><li class="empty">Nenhum acesso nesta aba.</li><?php endif; ?>
  </ul>
  <?php if ($session['role'] === 'master'): ?>
    <details class="adder">
    <summary>Novo acesso</summary>
    <form method="post" action="/credenciais" class="stack">
      <?= csrf_field() ?>
      <input type="hidden" name="client_id" value="<?= e((string) $client['id']) ?>">
      <input type="hidden" name="slug" value="<?= e((string) $project['slug']) ?>">
      <label>Serviço <input name="service_name" required maxlength="160"></label>
      <label>Categoria
        <select name="category_id" required>
          <?php $byGroup = []; foreach ($categories as $category) $byGroup[$category['group']][] = $category; ?>
          <?php foreach ($byGroup as $group => $items): ?>
            <optgroup label="<?= e(group_label((string) $group)) ?>">
              <?php foreach ($items as $category): ?><option value="<?= e((string) $category['id']) ?>"><?= e(category_label((string) $group, (string) $category['name'])) ?></option><?php endforeach; ?>
            </optgroup>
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
    </details>
  <?php endif; ?>
<?php endif; ?>
<p class="hint">Não troque senhas sem avisar o gestor de redes, Edigar.</p>
