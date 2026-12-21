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
            if (str_contains($text, $needle)) return '<img class="service" src="/assets/services/' . $file . '.svg" alt="">';
        }
        if ($text === 'x') return '<img class="service" src="/assets/services/x.svg" alt="">';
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
