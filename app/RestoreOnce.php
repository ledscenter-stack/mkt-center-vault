<?php
declare(strict_types=1);

namespace App;

use Throwable;

/** Importa backup-cofre.json uma vez e apaga o arquivo. */
final class RestoreOnce
{
    public static function runIfPending(string $webRoot): void
    {
        $backupPath = self::backupPath($webRoot);
        if (!is_file($backupPath)) return;

        $statusPath = dirname($backupPath) . '/storage/restore-status.txt';
        try {
            self::import($backupPath);
            @unlink($backupPath);
            @file_put_contents($statusPath, 'ok ' . gmdate('c') . "\n");
            error_log('[mcv] restore-once: credenciais importadas e backup removido');
        } catch (Throwable $e) {
            @file_put_contents($statusPath, 'fail ' . gmdate('c') . ' ' . $e->getMessage() . "\n");
            error_log('[mcv] restore-once falhou: ' . $e->getMessage());
        }
    }

    private static function backupPath(string $webRoot): string
    {
        $parent = dirname($webRoot);
        foreach ([
            "$webRoot/private/backup-cofre.json",
            "$parent/private/backup-cofre.json",
        ] as $path) {
            if (is_file($path)) return $path;
        }
        return "$webRoot/private/backup-cofre.json";
    }

    private static function import(string $backupPath): void
    {
        $backup = json_decode((string) file_get_contents($backupPath), true, 512, JSON_THROW_ON_ERROR);
        if (!isset($backup['credentials'][0]['organization_id'])) {
            throw new \RuntimeException('backup sem credentials');
        }
        $oldOrg = $backup['credentials'][0]['organization_id'];
        $org = Db::one('SELECT id FROM organizations ORDER BY created_at LIMIT 1');
        if (!$org) throw new \RuntimeException('sem organização');

        if ($org['id'] !== $oldOrg) {
            Db::pdo()->exec('SET FOREIGN_KEY_CHECKS=0');
            Db::exec('UPDATE organizations SET id = ? WHERE id = ?', [$oldOrg, $org['id']]);
            foreach ([
                'security_settings', 'organization_members', 'member_scopes', 'invitations', 'clients',
                'projects', 'credential_categories', 'credentials', 'project_credentials',
                'payment_categories', 'media_files', 'audit_logs',
            ] as $table) {
                Db::exec("UPDATE `$table` SET organization_id = ? WHERE organization_id = ?", [$oldOrg, $org['id']]);
            }
            Db::pdo()->exec('SET FOREIGN_KEY_CHECKS=1');
        }

        $client = Db::one('SELECT id FROM clients WHERE organization_id = ? AND name = ?', [$oldOrg, 'Rádio Conexão Católica']);
        if (!$client) throw new \RuntimeException('cliente Rádio ausente');

        $map = [
            'Instagram oficial' => ['social', 'Instagram', null, 'https://instagram.com/', null],
            'Gmail da rádio' => ['other', 'Outros', null, 'https://mail.google.com/', null],
            'Gmail oficial da rádio' => ['other', 'Outros', 'radioconexaocatolicaoficial@gmail.com', 'https://mail.google.com/', 'radioconexaocatolicaoficial@gmail.com'],
            'TikTok da rádio' => ['social', 'TikTok', null, 'https://www.tiktok.com/', null],
            'GitHub da rádio' => ['development', 'GitHub', null, 'https://github.com/', null],
            'YouTube da rádio' => ['social', 'YouTube', 'radioconexaocatolicaoficial@gmail.com', 'https://youtube.com/@radioconexaocatolicaofical', 'radioconexaocatolicaoficial@gmail.com'],
            'X (Twitter) da rádio' => ['social', 'X', null, 'https://x.com/', null],
            'Hostinger (hospedagem da rádio)' => ['hosting', 'Hostinger', null, 'https://hpanel.hostinger.com/', null],
        ];

        foreach ($backup['credentials'] as $c) {
            $meta = $map[$c['service_name']] ?? ['other', 'Outros', null, null, null];
            [$group, $catName, $username, $url, $email] = $meta;
            $cat = Db::one(
                'SELECT id FROM credential_categories WHERE organization_id = ? AND `group` = ? AND name = ?',
                [$oldOrg, $group, $catName]
            );
            if (!$cat) throw new \RuntimeException("categoria ausente $group/$catName");
            Db::exec(
                'INSERT INTO credentials (
                    id, organization_id, client_id, category_id, service_name, access_url, username, login_email,
                    secret_ciphertext, recovery_ciphertext, notes_ciphertext, key_version, status
                 ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
                 ON DUPLICATE KEY UPDATE
                    client_id=VALUES(client_id), category_id=VALUES(category_id), service_name=VALUES(service_name),
                    access_url=VALUES(access_url), username=VALUES(username), login_email=VALUES(login_email),
                    secret_ciphertext=VALUES(secret_ciphertext), recovery_ciphertext=VALUES(recovery_ciphertext),
                    notes_ciphertext=VALUES(notes_ciphertext), key_version=VALUES(key_version), status=VALUES(status)',
                [
                    $c['id'], $oldOrg, $client['id'], $cat['id'], $c['service_name'], $url, $username, $email,
                    $c['secret_ciphertext'], $c['recovery_ciphertext'], $c['notes_ciphertext'],
                    (int) $c['key_version'], 'active',
                ]
            );
        }
    }
}
