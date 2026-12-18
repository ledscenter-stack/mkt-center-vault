<?php
declare(strict_types=1);

namespace App;

final class Authz
{
    /** @param array{role:string,memberId:string} $session */
    public static function canViewClient(array $session, string $clientId): bool
    {
        if ($session['role'] === 'master') return true;
        $row = Db::one(
            'SELECT 1 AS ok FROM member_scopes s
             LEFT JOIN projects p ON p.id = s.project_id
             WHERE s.member_id = ? AND (s.client_id = ? OR p.client_id = ?)
             LIMIT 1',
            [$session['memberId'], $clientId, $clientId]
        );
        return $row !== null;
    }
}
