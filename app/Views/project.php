<?php
/** @var array $project @var array $client @var string $tab @var array $session */
/** @var list<array<string, mixed>> $credentials @var list<array<string, mixed>> $media @var list<array<string, mixed>> $categories */
$erro = $_GET['erro'] ?? null;
$noteFor = static function (string $service) use ($project, $tab): ?string {
    foreach ($project['notes'][$tab] ?? [] as $note) {
        if (mb_stripos($service, $note['service']) !== false) return $note['text'];
    }
    return null;
};
?>
<header class="head">
  <?php if (!empty($project['logo'])): ?><img src="<?= e((string) $project['logo']) ?>" alt=""><?php endif; ?>
  <div>
    <h1><?= e((string) $project['title']) ?></h1>
    <p class="lead"><?= e((string) $project['subtitle']) ?></p>
  </div>
</header>
<?php if (is_string($erro) && $erro !== ''): ?><p class="alert"><?= e($erro) ?></p><?php endif; ?>

<?php if ($tab === 'midia'): ?>
  <ul class="cards">
    <?php foreach ($project['files'] ?? [] as $file): ?>
      <li class="card"><a class="line" href="<?= e(asset($file['path'])) ?>" target="_blank" rel="noreferrer">
        <span class="tile"><?= icon('midia') ?></span>
        <span class="grow"><strong><?= e($file['name']) ?></strong>
        <small><?= e($file['detail']) ?></small></span>
        <span class="round"><?= icon('abrir') ?></span>
      </a></li>
    <?php endforeach; ?>
    <?php foreach ($media as $file): ?>
      <li class="card line">
        <span class="tile"><?= icon('midia') ?></span>
        <a class="grow" href="/midia/<?= e((string) $file['id']) ?>"><strong><?= e((string) $file['original_name']) ?></strong>
        <small><?= number_format(((int) $file['size_bytes']) / 1024, 0, ',', '.') ?> KB</small></a>
      </li>
    <?php endforeach; ?>
    <?php if ($media === [] && empty($project['files'])): ?><li class="empty"><?= icon('midia') ?>Nenhum arquivo ainda.</li><?php endif; ?>
  </ul>
  <?php if ($session['role'] === 'master'): ?>
    <form method="post" action="/midia" enctype="multipart/form-data" class="stack card">
      <?= csrf_field() ?>
      <input type="hidden" name="client_id" value="<?= e((string) $client['id']) ?>">
      <input type="hidden" name="slug" value="<?= e((string) $project['slug']) ?>">
      <label>Enviar arquivo <input type="file" name="arquivo" required></label>
      <button type="submit">Enviar arquivo</button>
    </form>
  <?php endif; ?>
<?php elseif ($tab === 'info'): ?>
  <dl class="facts card">
    <dt>Cliente</dt><dd><?= e((string) $client['name']) ?></dd>
    <dt>O que guardamos</dt><dd><?= e((string) $project['subtitle']) ?></dd>
    <dt>Antes de trocar uma senha</dt><dd>Avise o gestor de redes, Edigar.</dd>
  </dl>
<?php elseif ($credentials !== [] || in_array($tab, ['redes', 'site', 'outros'], true)): ?>
  <p class="tip"><?= icon('info') ?><span><strong>Pediu código de verificação?</strong> Se qualquer rede pedir autenticação de dois fatores, peça o código ao Edigar.</span></p>
  <ul class="cards">
    <?php foreach ($credentials as $item): $note = $noteFor((string) $item['service_name']); ?>
      <li class="card cred" data-id="<?= e((string) $item['id']) ?>">
        <div class="line">
          <span class="tile"><?= service_icon((string) $item['service_name'], (string) $item['category_name']) ?></span>
          <div class="grow">
            <strong><?= e((string) $item['service_name']) ?></strong>
            <small><?= e((string) ($item['username'] ?: category_label((string) $item['category_group'], (string) $item['category_name']))) ?></small>
          </div>
          <?php if ($item['access_url']): ?><a class="round" href="<?= e((string) $item['access_url']) ?>" target="_blank" rel="noreferrer" aria-label="Abrir <?= e((string) $item['service_name']) ?>" title="Abrir"><?= icon('abrir') ?></a><?php endif; ?>
        </div>
        <?php if ($item['has_secret']): ?>
          <div class="vault">
            <span class="secret" aria-live="polite">••••••••••</span>
            <button class="bare" type="button" data-copy hidden aria-label="Copiar senha" title="Copiar senha"><?= icon('copiar', 'copy-icon') . icon('ok', 'done-icon') ?></button>
            <button class="bare eye" type="button" data-reveal aria-pressed="false" aria-label="Ver senha" title="Ver senha"><?= icon('olho-fechado', 'eye-closed') . icon('olho-aberto', 'eye-open') ?></button>
          </div>
        <?php endif; ?>
        <?php if ($note !== null): ?><p class="note"><?= e($note) ?></p><?php endif; ?>
      </li>
    <?php endforeach; ?>
    <?php if ($credentials === []): ?><li class="empty"><?= icon($tab) ?>Nenhum acesso nesta aba.</li><?php endif; ?>
  </ul>
  <?php if ($session['role'] === 'master'): ?>
    <details class="adder">
    <summary><?= icon('mais') ?>Novo acesso</summary>
    <form method="post" action="/credenciais" class="stack card">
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
      <label>Endereço <input name="access_url" type="url" placeholder="https://"></label>
      <label>Usuário <input name="username" autocapitalize="none"></label>
      <label>E-mail <input name="login_email" type="email"></label>
      <label>Senha <input name="secret" type="password" autocomplete="new-password"></label>
      <label>Observações <textarea name="notes"></textarea></label>
      <button type="submit">Guardar acesso</button>
    </form>
    </details>
  <?php endif; ?>
<?php endif; ?>
