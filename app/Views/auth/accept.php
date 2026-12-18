<?php /** @var array $invite @var string $token @var string|null $error */ ?>
<h1>Olá, <?= e((string) ($invite['full_name'] ?? $invite['username'])) ?></h1>
<p class="muted">Crie seu PIN para entrar como visualizador.</p>
<?php if ($error): ?><p class="alert"><?= e($error) ?></p><?php endif; ?>
<form method="post" action="/convite/<?= e($token) ?>" class="stack">
  <?= csrf_field() ?>
  <label>Seu usuário
    <input value="<?= e((string) $invite['username']) ?>" readonly>
  </label>
  <label>Crie seu PIN
    <input name="pin" inputmode="numeric" maxlength="6" pattern="\d{6}" required>
  </label>
  <label>Repita o PIN
    <input name="confirm" inputmode="numeric" maxlength="6" pattern="\d{6}" required>
  </label>
  <button type="submit">Criar PIN e entrar</button>
</form>
