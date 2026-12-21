<?php
declare(strict_types=1);

namespace App;

/** Projetos fixos do app (paridade com src/config/featured.ts). */
final class Projects
{
    /** @return list<array<string, mixed>> */
    public static function all(): array
    {
        return [
            self::radio(),
        ];
    }

    /** @return array<string, mixed>|null */
    public static function bySlug(string $slug): ?array
    {
        foreach (self::all() as $project) {
            if ($project['slug'] === $slug) return $project;
        }
        return null;
    }

    /** @return array<string, mixed>|null */
    public static function byClient(string $client): ?array
    {
        foreach (self::all() as $project) {
            if ($project['client'] === $client) return $project;
        }
        return null;
    }

    /** @return list<string> */
    public static function groupsForTab(string $tab): array
    {
        return match ($tab) {
            'redes' => ['social'],
            'site' => ['site', 'hosting', 'domain', 'development'],
            'outros' => ['other'],
            default => [],
        };
    }

    public static function tabLabel(string $tab): string
    {
        return match ($tab) {
            'redes' => 'Redes',
            'site' => 'Site',
            'midia' => 'Mídia kit',
            'outros' => 'E-mails',
            'info' => 'Informações',
            'historico' => 'Histórico',
            default => $tab,
        };
    }

    /** @return array<string, mixed> */
    private static function radio(): array
    {
        return [
            'slug' => 'radio',
            'title' => 'Rádio Conexão Católica',
            'short' => 'Rádio',
            'client' => 'Rádio Conexão Católica',
            'subtitle' => 'Site e redes sociais da rádio',
            'logo' => '/assets/projects/radio.png',
            'tabs' => ['redes', 'site', 'midia', 'outros', 'info'],
            'theme' => [
                'primary' => '#1E5FD8', 'primaryForeground' => '#FFFFFF', 'soft' => '#E8F0FD',
                'softForeground' => '#123C9C', 'sidebar' => '#0B2A6F', 'sidebarAccent' => '#163A8A',
                'sidebarBorder' => '#1A3F8F', 'sidebarMuted' => '#9DB4E6', 'highlight' => '#FFC928',
            ],
            'notes' => [
                'redes' => [
                    ['title' => 'Facebook: não tem senha', 'text' => 'Cada gestor entra pelo próprio Facebook. Para ter acesso, peça o convite da página ao Edigar.'],
                    ['title' => 'YouTube: entra pela conta do Gmail oficial', 'text' => 'Canal @radioconexaocatolicaofical. Faça login com radioconexaocatolicaoficial@gmail.com (a senha está na aba E-mails).'],
                ],
                'site' => [
                    ['title' => 'Hostinger pede código de verificação em duas etapas', 'text' => 'Ao entrar na Hostinger, ela envia um código. Peça o código ao Edigar.'],
                ],
            ],
        ];
    }
}
