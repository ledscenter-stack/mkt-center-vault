<?php
declare(strict_types=1);

namespace App;

/** Organização, três mestres e clientes dos projetos. Idempotente. */
final class Install
{
    /** @var list<array{username:string,fullName:string}> */
    private const MASTERS = [
        ['username' => 'edigar', 'fullName' => 'Edigar'],
        ['username' => 'roberto', 'fullName' => 'Roberto'],
        ['username' => 'aurelio', 'fullName' => 'Aurélio'],
    ];

    /** @var list<array{username:string,fullName:string}> */
    private const VIEWERS = [
        ['username' => 'vanessa', 'fullName' => 'Vanessa Castelão'],
        ['username' => 'gabriela', 'fullName' => 'Gabriela Del Vage'],
    ];
    private const CATEGORIES = [
        ['social', 'Instagram'], ['social', 'Facebook'], ['social', 'Meta Business'],
        ['social', 'Gerenciador de Anúncios'], ['social', 'TikTok'], ['social', 'YouTube'],
        ['social', 'LinkedIn'], ['social', 'Pinterest'], ['social', 'X'], ['social', 'Outras redes'],
        ['site', 'WordPress'], ['site', 'Painel administrativo'], ['site', 'Elementor'],
        ['site', 'WooCommerce'], ['site', 'FTP/SFTP'], ['site', 'Banco de dados'],
        ['site', 'cPanel'], ['site', 'Outros painéis'],
        ['hosting', 'Hostinger'], ['hosting', 'Locaweb'], ['hosting', 'VPS'], ['hosting', 'Cloudflare'],
        ['hosting', 'Servidores'], ['hosting', 'Outros provedores'],
        ['domain', 'Registro.br'], ['domain', 'Outros registradores'], ['domain', 'DNS'],
        ['domain', 'Painel de domínio'],
        ['development', 'GitHub'], ['development', 'Organizações'], ['development', 'Repositórios'],
        ['development', 'Tokens de acesso'], ['development', 'APIs'],
        ['development', 'Serviços de integração'],
        ['other', 'Outros'],
    ];

    public static function ensure(): void
    {
        $org = Db::one('SELECT id FROM organizations ORDER BY created_at LIMIT 1');
        $orgId = $org['id'] ?? null;
        if ($orgId === null) {
            $orgId = Db::uuid();
            Db::exec('INSERT INTO organizations (id, name) VALUES (?, ?)', [$orgId, 'MKT Center Marketing Digital']);
        }
        Db::exec('INSERT IGNORE INTO security_settings (organization_id) VALUES (?)', [$orgId]);

        foreach (self::MASTERS as $master) {
            self::user($orgId, $master['username'], $master['fullName'], 'master');
        }

        foreach (Projects::all() as $project) {
            $client = Db::one(
                'SELECT id FROM clients WHERE organization_id = ? AND name = ?',
                [$orgId, $project['client']]
            );
            if ($client) continue;
            Db::exec(
                'INSERT INTO clients (id, organization_id, name, status) VALUES (?, ?, ?, ?)',
                [Db::uuid(), $orgId, $project['client'], 'active']
            );
        }

        foreach (self::CATEGORIES as [$group, $name]) {
            Db::exec(
                'INSERT IGNORE INTO credential_categories (id, organization_id, `group`, name, is_system) VALUES (?, ?, ?, ?, 1)',
                [Db::uuid(), $orgId, $group, $name]
            );
        }

        $clientIds = array_column(
            Db::all('SELECT id FROM clients WHERE organization_id = ?', [$orgId]),
            'id'
        );
        foreach (self::VIEWERS as $viewer) {
            $memberId = self::user($orgId, $viewer['username'], $viewer['fullName'], 'viewer');
            foreach ($clientIds as $clientId) {
                $exists = Db::one(
                    'SELECT id FROM member_scopes WHERE member_id = ? AND client_id = ?',
                    [$memberId, $clientId]
                );
                if ($exists) continue;
                Db::exec(
                    'INSERT INTO member_scopes (id, organization_id, member_id, client_id) VALUES (?, ?, ?, ?)',
                    [Db::uuid(), $orgId, $memberId, $clientId]
                );
            }
        }
    }

    private static function user(string $orgId, string $username, string $fullName, string $role): string
    {
        $existing = Db::one(
            'SELECT u.id, m.id AS member_id FROM users u
             JOIN organization_members m ON m.user_id = u.id
             WHERE u.username = ? AND m.organization_id = ?',
            [$username, $orgId]
        );
        if ($existing) return $existing['member_id'];

        $userId = Db::uuid();
        $memberId = Db::uuid();
        Db::tx(function () use ($userId, $memberId, $orgId, $username, $fullName, $role) {
            Db::exec('INSERT INTO users (id, full_name, username) VALUES (?, ?, ?)', [$userId, $fullName, $username]);
            Db::exec(
                'INSERT INTO organization_members (id, organization_id, user_id, role) VALUES (?, ?, ?, ?)',
                [$memberId, $orgId, $userId, $role]
            );
            Db::exec('INSERT INTO auth_pins (user_id) VALUES (?)', [$userId]);
        });
        return $memberId;
    }
}
