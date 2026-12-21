<?php /** @var list<array<string, mixed>> $invites @var list<array<string, mixed>> $clients @var string|null $link @var string|null $error */ ?>
<h1>Convidar alguém</h1>
<p class="lead">A pessoa entra como visualizadora e vê só o cliente escolhido.</p>
<?php if ($error): ?><p class="alert"><?= e($error) ?></p><?php endif; ?>
<?php if ($link): ?><p class="note">Convite criado. Envie este link — ele só aparece agora.<br><a href="<?= e($link) ?>"><?= e($link) ?></a></p><?php endif; ?>
<form method="post" action="/convites" class="stack card">
  <?= csrf_field() ?>
  <label>Nome <input name="full_name" required maxlength="120"></label>
  <label>Usuário <input name="username" required pattern="[a-z0-9._-]{2,32}" autocapitalize="none"></label>
  <label>Cliente que pode ver
    <select name="client_id" required>
      <?php foreach ($clients as $client): ?>
        <option value="<?= e((string) $client['id']) ?>"><?= e((string) $client['name']) ?></option>
      <?php endforeach; ?>
    </select>
  </label>
  <button type="submit">Criar convite</button>
</form>
<h2>Convites enviados</h2>
<ul class="cards">
  <?php foreach ($invites as $invite): ?>
    <li class="card">
      <div class="grow">
        <strong><?= e((string) ($invite['full_name'] ?? $invite['username'])) ?></strong>
        <small>@<?= e((string) $invite['username']) ?>
          <?php if ($invite['accepted_at']): ?> · aceito
          <?php elseif ($invite['revoked_at']): ?> · revogado
          <?php else: ?> · até <?= e((string) $invite['expires_at']) ?>
          <?php endif; ?>
        </small>
      </div>
    </li>
  <?php endforeach; ?>
  <?php if ($invites === []): ?><li class="empty">Nenhum convite ainda.</li><?php endif; ?>
</ul>
