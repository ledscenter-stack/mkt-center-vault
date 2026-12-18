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
            self::roberto(),
            self::pousada(),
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
            'outros' => 'Outros',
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
                    ['title' => 'Facebook: não tem senha', 'text' => 'É uma página. O acesso é feito diretamente pelo Facebook pessoal de cada gestor.'],
                    ['title' => 'YouTube: entra pela conta do Gmail oficial', 'text' => 'Canal @radioconexaocatolicaofical. Faça login com radioconexaocatolicaoficial@gmail.com (a senha está em “Acessos ao Gmail”).'],
                ],
                'site' => [
                    ['title' => 'Hostinger pede código de verificação em duas etapas', 'text' => 'Ao entrar na Hostinger, ela envia um código. Peça o código ao Edigar.'],
                ],
            ],
        ];
    }

    /** @return array<string, mixed> */
    private static function roberto(): array
    {
        return [
            'slug' => 'roberto',
            'title' => 'Site do Roberto',
            'short' => 'Roberto',
            'client' => 'Roberto',
            'subtitle' => 'Site do Roberto',
            'logo' => null,
            'tabs' => ['site', 'redes', 'midia', 'outros', 'info'],
            'theme' => [
                'primary' => '#1B4FA0', 'primaryForeground' => '#FFFFFF', 'soft' => '#E7EEF9',
                'softForeground' => '#123A78', 'sidebar' => '#0E2350', 'sidebarAccent' => '#183466',
                'sidebarBorder' => '#1C3A70', 'sidebarMuted' => '#A3B4D6', 'highlight' => '#4FB3E8',
            ],
            'notes' => [],
        ];
    }

    /** @return array<string, mixed> */
    private static function pousada(): array
    {
        return [
            'slug' => 'pousada',
            'title' => 'Pousada',
            'short' => 'Pousada',
            'client' => 'Pousada',
            'subtitle' => 'Site e redes sociais da pousada',
            'logo' => null,
            'tabs' => ['redes', 'site', 'midia', 'outros', 'info'],
            'theme' => [
                'primary' => '#1F7A5C', 'primaryForeground' => '#FFFFFF', 'soft' => '#E4F3EC',
                'softForeground' => '#145240', 'sidebar' => '#123D30', 'sidebarAccent' => '#1A4D3D',
                'sidebarBorder' => '#1F5544', 'sidebarMuted' => '#9CC7B6', 'highlight' => '#E8B04B',
            ],
            'notes' => [],
        ];
    }
}
