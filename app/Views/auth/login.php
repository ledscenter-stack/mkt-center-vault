<?php
/** @var list<array{username:string,fullName:string,isMaster:bool,hasPin:bool}> $users */
/** @var array{username:string,fullName:string,isMaster:bool,hasPin:bool}|null $selected */
/** @var string|null $notice @var string|null $error */
?>
<?php if ($selected === null): ?>
  <h1>Quem está acessando?</h1>
  <p class="muted">Toque no seu nome para entrar.</p>
  <?php if ($notice): ?><p class="alert"><?= e($notice) ?></p><?php endif; ?>
  <?php if ($users === []): ?>
    <p class="alert">Nenhum usuário disponível ainda.</p>
  <?php else: ?>
    <ul class="people">
      <?php foreach ($users as $user): ?>
        <li>
          <a class="person" href="/login?u=<?= e($user['username']) ?>">
            <?= avatar_html($user['username'], $user['fullName'], $user['isMaster']) ?>
            <span>
              <strong><?= e($user['fullName']) ?></strong>
              <small><?= $user['isMaster'] ? 'Administrador mestre' : 'Visualizador' ?><?= $user['hasPin'] ? '' : ' · primeiro acesso' ?></small>
            </span>
          </a>
        </li>
      <?php endforeach; ?>
    </ul>
  <?php endif; ?>
<?php else: ?>
  <div class="center">
    <?= avatar_html($selected['username'], $selected['fullName'], $selected['isMaster']) ?>
    <h1>Olá, <?= e($selected['fullName']) ?></h1>
    <a class="text" href="/login?trocar=1">Não é você? Trocar usuário</a>
  </div>
  <?php if ($error): ?><p class="alert"><?= e($error) ?></p><?php endif; ?>
  <?php if ($selected['hasPin']): ?>
    <form method="post" action="/login/pin" class="stack">
      <?= csrf_field() ?>
      <input type="hidden" name="username" value="<?= e($selected['username']) ?>">
      <label>Digite seu PIN
        <input name="pin" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="\d{6}" required autofocus>
      </label>
      <button type="submit">Entrar</button>
    </form>
  <?php else: ?>
    <form method="post" action="/login/primeiro-acesso" class="stack">
      <?= csrf_field() ?>
      <input type="hidden" name="username" value="<?= e($selected['username']) ?>">
      <p class="note"><strong>Primeiro acesso.</strong> Crie seu PIN de 6 números. Ele será pedido sempre que você entrar.</p>
      <label>Crie seu PIN
        <input name="pin" inputmode="numeric" autocomplete="off" maxlength="6" pattern="\d{6}" required autofocus>
      </label>
      <label>Repita o PIN
        <input name="confirm" inputmode="numeric" autocomplete="off" maxlength="6" pattern="\d{6}" required>
      </label>
      <button type="submit">Criar PIN e entrar</button>
    </form>
  <?php endif; ?>
<?php endif; ?>
<p class="support"><a href="https://wa.me/5511978909876?text=Ol%C3%A1%21%20Esqueci%20meu%20PIN%20do%20Seguran%C3%A7a%20Web%20MKTCenter%20e%20preciso%20de%20ajuda.">Esqueci meu PIN · (11) 97890-9876</a></p>
