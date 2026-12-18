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

function avatar_html(string $username, string $name, bool $highlight = false): string
{
    $class = 'avatar' . ($highlight ? ' avatar-master' : '');
    $file = dirname(__DIR__) . '/assets/avatars/' . $username . '.jpg';
    if (is_file($file)) {
        return '<img class="' . $class . '" src="/assets/avatars/' . e($username) . '.jpg" alt="">';
    }
    $initial = mb_strtoupper(mb_substr($name, 0, 1));
    return '<span class="' . $class . '" aria-hidden="true">' . e($initial) . '</span>';
}
