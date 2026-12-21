<?php
declare(strict_types=1);

/** Escape obrigatório de toda saída HTML. */
function e(?string $value): string
{
    return htmlspecialchars($value ?? '', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function csrf_field(): string
{
    return '<input type="hidden" name="_csrf" value="' . e(\App\Security\Csrf::token()) . '">';
}

function avatar_html(string $username, string $name, bool $highlight = true): string
{
    // Círculo amarelo em todos os usuários (o parâmetro $highlight fica só por compatibilidade).
    $class = 'avatar avatar-ring';
    $file = dirname(__DIR__) . '/assets/avatars/' . $username . '.jpg';
    if (is_file($file)) {
        return '<img class="' . $class . '" src="/assets/avatars/' . e($username) . '.jpg" alt="">';
    }
    $initial = mb_strtoupper(mb_substr($name, 0, 1));
    return '<span class="' . $class . '" aria-hidden="true">' . e($initial) . '</span>';
}

/** URL do arquivo público com a data de alteração, para o navegador e a CDN não usarem versão velha. */
function asset(string $path): string
{
    $time = @filemtime(dirname(__DIR__) . $path);
    return $path . ($time ? '?v=' . $time : '');
}

/** Ícone branco; a cor da rede vem da classe on-… no CSS. */
function service_image(string $file): string
{
    return '<img class="service on-' . $file . '" src="' . asset('/assets/services/' . $file . '.svg') . '" alt="">';
}

/** Ícone do serviço (pelo nome do acesso, depois pela categoria) ou a inicial. */
function service_icon(string $service, string $category): string
{
    $icons = [
        'gmail' => 'gmail', 'instagram' => 'instagram', 'facebook' => 'facebook', 'linkedin' => 'linkedin',
        'tiktok' => 'tiktok', 'youtube' => 'youtube', 'github' => 'github', 'hostinger' => 'hostinger',
        'pinterest' => 'pinterest', 'wordpress' => 'wordpress', 'cloudflare' => 'cloudflare', 'meta business' => 'meta',
        'twitter' => 'x',
    ];
    foreach ([$service, $category] as $text) {
        $text = mb_strtolower($text);
        foreach ($icons as $needle => $file) {
            if (str_contains($text, $needle)) return service_image($file);
        }
        if ($text === 'x') return service_image('x');
    }
    return '<span class="service" aria-hidden="true">' . e(mb_strtoupper(mb_substr($service, 0, 1))) . '</span>';
}

/** O grupo "other" guarda os e-mails; a categoria dele no banco se chama "Outros". */
function category_label(string $group, string $name): string
{
    return $group === 'other' && $name === 'Outros' ? 'E-mail' : $name;
}

/** Nome em português do grupo de categorias. */
function group_label(string $group): string
{
    return [
        'social' => 'Redes sociais', 'site' => 'Site', 'hosting' => 'Hospedagem',
        'domain' => 'Domínio', 'development' => 'Desenvolvimento', 'other' => 'E-mails',
    ][$group] ?? $group;
}

/** Ícone de linha (24x24), sempre decorativo: o texto ou aria-label fica no elemento em volta. */
function icon(string $name, string $class = ''): string
{
    $paths = [
        'redes' => '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.3 10.7 7.4-4.4M8.3 13.3l7.4 4.4"/>',
        'site' => '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.5 3.9 5.5 3.9 9s-1.3 6.5-3.9 9c-2.6-2.5-3.9-5.5-3.9-9S9.4 5.5 12 3Z"/>',
        'midia' => '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5-4.5 3.5 3 3-2.5 5 4"/>',
        'outros' => '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7.5 8 5.5 8-5.5"/>',
        'info' => '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.8v.1"/>',
        'abrir' => '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
        'copiar' => '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15a2 2 0 0 1-1-1.7V6a2 2 0 0 1 2-2h7.3A2 2 0 0 1 15 5"/>',
        'ok' => '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
        'mais' => '<path d="M12 5v14M5 12h14"/>',
        'olho-fechado' => '<path d="M2.5 9.5c2.4 3.6 5.6 5.4 9.5 5.4s7.1-1.8 9.5-5.4"/><path d="M4.6 12.6 2.8 15M9 14.7l-.8 3M15 14.7l.8 3M19.4 12.6l1.8 2.4"/>',
        'olho-aberto' => '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    ];
    return '<svg class="icon ' . $class . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        . ($paths[$name] ?? '') . '</svg>';
}

/** Metadados do aplicativo instalável, iguais em todas as telas. */
function app_head(): string
{
    return '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#090a0c">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black">
  <meta name="apple-mobile-web-app-title" content="Cofre MKT">
  <link rel="manifest" href="/assets/app.webmanifest">
  <link rel="apple-touch-icon" href="/assets/icons/icon-192.png">
  <link rel="icon" href="/assets/brand/logo.png">
  <link rel="stylesheet" href="' . e(asset('/assets/app.css')) . '">';
}
