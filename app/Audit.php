<?php
declare(strict_types=1);

namespace App;

/** Auditoria somente-inserção. Ação no formato entidade.verbo. */
final class Audit
{
    /** @param array<string, mixed> $metadata */
    public static function log(
        string $action,
        ?string $actorId,
        ?string $orgId,
        ?string $entityType = null,
        ?string $entityId = null,
        array $metadata = [],
        ?string $ip = null,
        ?string $userAgent = null,
    ): void {
        Db::exec(
            'INSERT INTO audit_logs (organization_id, actor_id, action, entity_type, entity_id, ip, user_agent, metadata)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $orgId,
                $actorId,
                $action,
                $entityType,
                $entityId,
                $ip,
                $userAgent !== null ? mb_substr($userAgent, 0, 400) : null,
                json_encode($metadata, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            ]
        );
    }
}
