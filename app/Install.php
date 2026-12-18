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

    /** @var list<array{0:string,1:string}> */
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
            $existing = Db::one('SELECT id FROM users WHERE username = ?', [$master['username']]);
            if ($existing) continue;
            $userId = Db::uuid();
            $memberId = Db::uuid();
            Db::tx(function () use ($userId, $memberId, $orgId, $master) {
                Db::exec(
                    'INSERT INTO users (id, full_name, username) VALUES (?, ?, ?)',
                    [$userId, $master['fullName'], $master['username']]
                );
                Db::exec(
                    'INSERT INTO organization_members (id, organization_id, user_id, role) VALUES (?, ?, ?, ?)',
                    [$memberId, $orgId, $userId, 'master']
                );
                Db::exec('INSERT INTO auth_pins (user_id) VALUES (?)', [$userId]);
            });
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
    }
}
