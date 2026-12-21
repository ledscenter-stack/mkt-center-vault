<?php
declare(strict_types=1);

namespace App;

use App\Http\HttpException;
use App\Http\Request;
use App\Http\Response;
use App\Security\Csrf;
use App\Security\PinAuth;
use App\Security\PinCrypto;
use App\Security\RateLimit;
use App\Security\Session;
use App\Security\VaultCrypto;
use App\Security\VaultException;

/** Telas e ações do cofre. */
final class Site
{
    private const LAST_USER = 'mcv_last_user';

    public static function home(Request $request, array $params = []): Response
    {
        return Session::current() ? Response::redirect('/dashboard') : Response::redirect('/login');
    }

    public static function loginForm(Request $request, array $params = []): Response
    {
        if (Session::current()) return Response::redirect('/dashboard');
        $users = self::loginUsers();
        $username = $request->query('trocar') === '1'
            ? null
            : ($request->query('u') ?? $request->cookie(self::LAST_USER));
        $selected = null;
        foreach ($users as $user) {
            if ($user['username'] === $username) $selected = $user;
        }
        $notices = [
            'sem-acesso' => 'Seu acesso está desativado ou não foi encontrado.',
            'link-invalido' => 'Link inválido ou expirado. Solicite um novo.',
        ];
        $erro = $request->query('erro') ?? '';
        $response = Response::html(self::view('layout/auth', [
            'title' => 'Entrar',
            'content' => self::view('auth/login', [
                'users' => $users,
                'selected' => $selected,
                'notice' => $notices[$erro] ?? null,
                'error' => $request->query('msg'),
            ]),
        ]));
        if ($request->query('trocar') === '1') $response->cookie(self::LAST_USER, '', 0);
        return $response;
    }

    public static function loginPin(Request $request, array $params = []): Response
    {
        $username = strtolower(trim($request->input('username')));
        $pin = $request->input('pin');
        if (!RateLimit::hit($request->ip())) {
            return self::back($username, 'Muitas tentativas deste endereço. Espere alguns minutos.');
        }
        $account = PinAuth::account($username);
        if ($account === null || !is_string($account['pin']['pin_hash']) || $account['pin']['pin_hash'] === '') {
            return self::back($username, PinAuth::GENERIC);
        }
        $problem = PinAuth::check($account, $pin, $request);
        if ($problem !== null) return self::back($username, $problem);
        Session::login($account['user']['id']);
        Db::exec('UPDATE users SET last_sign_in_at = UTC_TIMESTAMP(6) WHERE id = ?', [$account['user']['id']]);
        Audit::log('auth.login', $account['user']['id'], $account['member']['organization_id'], null, null, [], $request->ip(), $request->userAgent());
        return Response::redirect('/dashboard')->cookie(self::LAST_USER, $username, 31536000);
    }

    public static function firstPin(Request $request, array $params = []): Response
    {
        $username = strtolower(trim($request->input('username')));
        $pin = $request->input('pin');
        $confirm = $request->input('confirm');
        $problem = PinCrypto::problem($pin);
        if ($problem !== null) return self::back($username, $problem);
        if ($pin !== $confirm) return self::back($username, 'Os PINs não conferem');
        $account = PinAuth::account($username);
        if ($account === null) return self::back($username, 'Usuário não encontrado.');
        if (is_string($account['pin']['pin_hash']) && $account['pin']['pin_hash'] !== '') {
            return self::back($username, 'Este usuário já tem PIN. Use a tela de PIN.');
        }
        try {
            $hash = PinCrypto::hash($pin, 'pin');
            $updated = Db::exec(
                'UPDATE auth_pins SET pin_hash = ?, pin_set_at = UTC_TIMESTAMP(6) WHERE user_id = ? AND pin_hash IS NULL',
                [$hash, $account['user']['id']]
            );
            if ($updated !== 1) return self::back($username, 'Este usuário já tem PIN. Use a tela de PIN.');
            Audit::log('auth.pin_created', $account['user']['id'], $account['member']['organization_id'], null, null, [], $request->ip(), $request->userAgent());
            Session::login($account['user']['id']);
            return Response::redirect('/dashboard')->cookie(self::LAST_USER, $username, 31536000);
        } catch (\Throwable $e) {
            error_log('[mcv] firstPin: ' . $e->getMessage());
            return self::back($username, 'Não foi possível criar o PIN. Tente de novo.');
        }
    }

    public static function logout(Request $request, array $params = []): Response
    {
        $session = Session::current();
        if ($session) Audit::log('auth.logout', $session['userId'], $session['organizationId'], null, null, [], $request->ip(), $request->userAgent());
        Session::logout();
        $motivo = $request->query('motivo');
        return Response::redirect('/login' . ($motivo ? '?erro=' . rawurlencode($motivo) : ''));
    }

    public static function dashboard(Request $request, array $params = []): Response
    {
        $session = Session::current();
        $cards = [];
        foreach (Projects::all() as $project) {
            $client = self::clientByName($session['organizationId'], $project['client']);
            $count = 0;
            if ($client && Authz::canViewClient($session, $client['id'])) {
                $count = (int) (Db::one(
                    "SELECT COUNT(*) AS c FROM credentials WHERE client_id = ? AND status = 'active'",
                    [$client['id']]
                )['c'] ?? 0);
            }
            $cards[] = $project + ['credentials' => $count, 'allowed' => $client && Authz::canViewClient($session, $client['id'])];
        }
        // Com um projeto só, a tela de escolha não ajuda: abre direto nele.
        $allowed = array_values(array_filter($cards, static fn (array $card) => $card['allowed']));
        if (count($allowed) === 1) return Response::redirect('/projetos/' . $allowed[0]['slug']);
        return self::app($session, 'Início', 'dashboard', ['cards' => $cards, 'session' => $session]);
    }

    public static function project(Request $request, array $params): Response
    {
        $session = Session::current();
        $project = Projects::bySlug($params['slug'] ?? '');
        if ($project === null) return Response::html(self::missing(), 404);
        $client = self::clientByName($session['organizationId'], $project['client']);
        if ($client === null || !Authz::canViewClient($session, $client['id'])) {
            return Response::html(self::missing(), 404);
        }
        $tabs = $project['tabs'];
        $tab = $request->query('aba') ?? $tabs[0];
        if (!in_array($tab, $tabs, true)) $tab = $tabs[0];
        $groups = Projects::groupsForTab($tab);
        $credentials = [];
        if ($groups) {
            $marks = implode(',', array_fill(0, count($groups), '?'));
            $credentials = Db::all(
                "SELECT c.id, c.service_name, c.username, c.access_url, c.login_email, c.secret_ciphertext IS NOT NULL AS has_secret, cat.name AS category_name, cat.`group` AS category_group
                 FROM credentials c
                 JOIN credential_categories cat ON cat.id = c.category_id
                 WHERE c.client_id = ? AND c.status = 'active' AND cat.`group` IN ($marks)
                 ORDER BY cat.name, c.service_name",
                array_merge([$client['id']], $groups)
            );
        }
        $media = $tab === 'midia'
            ? Db::all('SELECT id, original_name, mime, size_bytes, category, created_at FROM media_files WHERE client_id = ? ORDER BY created_at DESC', [$client['id']])
            : [];
        $categories = Db::all(
            'SELECT id, `group`, name FROM credential_categories WHERE organization_id = ? ORDER BY `group`, name',
            [$session['organizationId']]
        );
        return self::app($session, $project['title'], 'project', [
            'session' => $session,
            'project' => $project,
            'client' => $client,
            'tab' => $tab,
            'credentials' => $credentials,
            'media' => $media,
            'categories' => $categories,
        ], $project);
    }

    public static function saveCredential(Request $request, array $params = []): Response
    {
        $session = Session::current();
        if ($denied = self::master($session)) return $denied;
        $id = $request->input('id');
        $clientId = $request->input('client_id');
        $categoryId = $request->input('category_id');
        $service = trim($request->input('service_name'));
        $slug = $request->input('slug');
        if ($service === '' || $clientId === '' || $categoryId === '') {
            return Response::redirect('/projetos/' . rawurlencode($slug) . '?erro=' . rawurlencode('Preencha o serviço e a categoria.'));
        }
        if (!Authz::canViewClient($session, $clientId)) return Response::html(self::missing(), 404);
        $username = self::nullable($request->input('username'));
        $email = self::nullable(strtolower(trim($request->input('login_email'))));
        $url = self::nullable($request->input('access_url'));
        $secret = $request->input('secret');
        $notes = $request->input('notes');

        if ($id === '') {
            $id = Db::uuid();
            Db::exec(
                'INSERT INTO credentials (id, organization_id, client_id, category_id, service_name, access_url, username, login_email, secret_ciphertext, notes_ciphertext, key_version, created_by, updated_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $id, $session['organizationId'], $clientId, $categoryId, $service, $url, $username, $email,
                    $secret === '' ? null : VaultCrypto::encrypt($secret, $session['organizationId'], $id, 'secret'),
                    $notes === '' ? null : VaultCrypto::encrypt($notes, $session['organizationId'], $id, 'notes'),
                    VaultCrypto::currentKeyId(), $session['userId'], $session['userId'],
                ]
            );
            Audit::log('credential.created', $session['userId'], $session['organizationId'], 'credential', $id, [], $request->ip(), $request->userAgent());
        } else {
            $row = Db::one('SELECT id, client_id FROM credentials WHERE id = ? AND organization_id = ?', [$id, $session['organizationId']]);
            if ($row === null || !Authz::canViewClient($session, $row['client_id'])) return Response::html(self::missing(), 404);
            $sets = 'service_name = ?, access_url = ?, username = ?, login_email = ?, category_id = ?, updated_by = ?';
            $params = [$service, $url, $username, $email, $categoryId, $session['userId']];
            if ($secret !== '') {
                $sets .= ', secret_ciphertext = ?, key_version = ?, secret_changed_at = UTC_TIMESTAMP(6)';
                $params[] = VaultCrypto::encrypt($secret, $session['organizationId'], $id, 'secret');
                $params[] = VaultCrypto::currentKeyId();
            }
            if ($notes !== '') {
                $sets .= ', notes_ciphertext = ?';
                $params[] = VaultCrypto::encrypt($notes, $session['organizationId'], $id, 'notes');
            }
            $params[] = $id;
            Db::exec("UPDATE credentials SET $sets WHERE id = ?", $params);
            Audit::log('credential.updated', $session['userId'], $session['organizationId'], 'credential', $id, [], $request->ip(), $request->userAgent());
        }
        return Response::redirect('/projetos/' . rawurlencode($slug));
    }

    public static function reveal(Request $request, array $params): Response
    {
        $session = Session::current();
        $row = Db::one(
            'SELECT id, client_id, organization_id, username, secret_ciphertext FROM credentials WHERE id = ? AND organization_id = ?',
            [$params['id'] ?? '', $session['organizationId']]
        );
        if ($row === null || !Authz::canViewClient($session, $row['client_id'])) {
            return Response::json(['ok' => false, 'message' => 'Não encontrado'], 404);
        }
        try {
            $secret = is_string($row['secret_ciphertext']) && $row['secret_ciphertext'] !== ''
                ? VaultCrypto::decrypt($row['secret_ciphertext'], $row['organization_id'], $row['id'], 'secret')
                : '';
        } catch (VaultException) {
            return Response::json(['ok' => false, 'message' => 'Não foi possível abrir este segredo (dado inválido ou chave ausente).'], 422);
        }
        Audit::log('credential.revealed', $session['userId'], $session['organizationId'], 'credential', $row['id'], [], $request->ip(), $request->userAgent());
        return Response::json(['ok' => true, 'secret' => $secret, 'username' => $row['username']]);
    }

    public static function users(Request $request, array $params = []): Response
    {
        $session = Session::current();
        if ($denied = self::master($session)) return $denied;
        $rows = Db::all(
            'SELECT u.id, u.full_name, u.username, m.id AS member_id, m.role, m.status, p.pin_hash
             FROM organization_members m
             JOIN users u ON u.id = m.user_id
             LEFT JOIN auth_pins p ON p.user_id = u.id
             WHERE m.organization_id = ?
             ORDER BY m.role DESC, u.full_name',
            [$session['organizationId']]
        );
        return self::app($session, 'Pessoas com acesso', 'users', ['people' => $rows, 'session' => $session]);
    }

    public static function userStatus(Request $request, array $params): Response
    {
        $session = Session::current();
        if ($denied = self::master($session)) return $denied;
        $status = $request->input('status') === 'inactive' ? 'inactive' : 'active';
        $member = Db::one(
            'SELECT id, role, status, user_id FROM organization_members WHERE id = ? AND organization_id = ?',
            [$params['id'] ?? '', $session['organizationId']]
        );
        if ($member === null) return Response::redirect('/usuarios');
        if ($member['role'] === 'master' && $status === 'inactive') {
            $active = (int) (Db::one(
                "SELECT COUNT(*) AS c FROM organization_members WHERE organization_id = ? AND role = 'master' AND status = 'active'",
                [$session['organizationId']]
            )['c'] ?? 0);
            if ($member['status'] === 'active' && $active <= 1) {
                return Response::redirect('/usuarios?erro=' . rawurlencode('A organização precisa de pelo menos um administrador mestre ativo'));
            }
        }
        Db::exec('UPDATE organization_members SET status = ? WHERE id = ?', [$status, $member['id']]);
        if ($status === 'inactive') Session::bumpVersion($member['user_id']);
        Audit::log('member.status', $session['userId'], $session['organizationId'], 'member', $member['id'], ['status' => $status], $request->ip(), $request->userAgent());
        return Response::redirect('/usuarios');
    }

    public static function resetPin(Request $request, array $params): Response
    {
        $session = Session::current();
        if ($denied = self::master($session)) return $denied;
        $member = Db::one(
            'SELECT user_id FROM organization_members WHERE id = ? AND organization_id = ?',
            [$params['id'] ?? '', $session['organizationId']]
        );
        if ($member === null) return Response::redirect('/usuarios');
        Db::exec(
            'UPDATE auth_pins SET pin_hash = NULL, pin_set_at = NULL, failed_attempts = 0, lock_count = 0, locked_until = NULL WHERE user_id = ?',
            [$member['user_id']]
        );
        Session::bumpVersion($member['user_id']);
        Audit::log('auth.pin_reset', $session['userId'], $session['organizationId'], 'user', $member['user_id'], [], $request->ip(), $request->userAgent());
        return Response::redirect('/usuarios');
    }

    public static function invites(Request $request, array $params = []): Response
    {
        $session = Session::current();
        if ($denied = self::master($session)) return $denied;
        $rows = Db::all(
            'SELECT id, full_name, username, role, expires_at, accepted_at, revoked_at, created_at
             FROM invitations WHERE organization_id = ? ORDER BY created_at DESC',
            [$session['organizationId']]
        );
        $clients = Db::all(
            'SELECT id, name FROM clients WHERE organization_id = ? AND status = ? ORDER BY name',
            [$session['organizationId'], 'active']
        );
        $clients = array_values(array_filter($clients, static fn (array $c) => Projects::byClient($c['name']) !== null));
        return self::app($session, 'Convidar alguém', 'invites', [
            'invites' => $rows,
            'clients' => $clients,
            'session' => $session,
            'link' => $request->query('link'),
            'error' => $request->query('erro'),
        ]);
    }

    public static function createInvite(Request $request, array $params = []): Response
    {
        $session = Session::current();
        if ($denied = self::master($session)) return $denied;
        $name = trim($request->input('full_name'));
        $username = strtolower(trim($request->input('username')));
        $clientIds = $request->input('client_id') !== '' ? [$request->input('client_id')] : [];
        if (mb_strlen($name) < 2 || !preg_match('/^[a-z0-9._-]{2,32}$/', $username)) {
            return Response::redirect('/convites?erro=' . rawurlencode('Informe o nome e um usuário válido.'));
        }
        if ($clientIds === []) {
            return Response::redirect('/convites?erro=' . rawurlencode('Escolha ao menos um cliente ou projeto para o visualizador.'));
        }
        if (Db::one('SELECT id FROM users WHERE username = ?', [$username])) {
            return Response::redirect('/convites?erro=' . rawurlencode('Este nome de usuário já existe'));
        }
        $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
        $id = Db::uuid();
        Db::exec(
            'INSERT INTO invitations (id, organization_id, full_name, username, role, client_ids, project_ids, token_hash, expires_at, invited_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 7 DAY), ?)',
            [$id, $session['organizationId'], $name, $username, 'viewer', json_encode($clientIds), '[]', hash('sha256', $token), $session['userId']]
        );
        Audit::log('invitation.created', $session['userId'], $session['organizationId'], 'invitation', $id, ['username' => $username], $request->ip(), $request->userAgent());
        $link = rtrim(Config::get('APP_URL'), '/') . '/convite/' . $token;
        return Response::redirect('/convites?link=' . rawurlencode($link));
    }

    /** @param array<string, string> $params */
    public static function acceptForm(Request $request, array $params): Response
    {
        $invite = self::openInvite($params['token'] ?? '');
        if ($invite === null) return Response::redirect('/login?erro=link-invalido');
        return Response::html(self::view('layout/auth', [
            'title' => 'Aceitar convite',
            'content' => self::view('auth/accept', ['invite' => $invite, 'token' => $params['token'], 'error' => $request->query('erro')]),
        ]));
    }

    /** @param array<string, string> $params */
    public static function accept(Request $request, array $params): Response
    {
        $token = $params['token'] ?? '';
        $invite = self::openInvite($token);
        if ($invite === null) return Response::redirect('/login?erro=link-invalido');
        $pin = $request->input('pin');
        $problem = PinCrypto::problem($pin);
        if ($problem !== null || $pin !== $request->input('confirm')) {
            return Response::redirect('/convite/' . rawurlencode($token) . '?erro=' . rawurlencode($problem ?? 'Os PINs não conferem'));
        }
        if (Db::one('SELECT id FROM users WHERE username = ?', [$invite['username']])) {
            return Response::redirect('/convite/' . rawurlencode($token) . '?erro=' . rawurlencode('Este nome de usuário já existe. Peça um novo convite.'));
        }
        $userId = Db::uuid();
        $memberId = Db::uuid();
        Db::tx(function () use ($invite, $userId, $memberId, $pin, $token) {
            Db::exec('INSERT INTO users (id, full_name, username) VALUES (?, ?, ?)', [$userId, $invite['full_name'], $invite['username']]);
            Db::exec(
                'INSERT INTO organization_members (id, organization_id, user_id, role, invited_by) VALUES (?, ?, ?, ?, ?)',
                [$memberId, $invite['organization_id'], $userId, 'viewer', $invite['invited_by']]
            );
            foreach (json_decode((string) $invite['client_ids'], true) ?: [] as $clientId) {
                if (is_string($clientId)) {
                    Db::exec(
                        'INSERT INTO member_scopes (id, organization_id, member_id, client_id) VALUES (?, ?, ?, ?)',
                        [Db::uuid(), $invite['organization_id'], $memberId, $clientId]
                    );
                }
            }
            Db::exec(
                'INSERT INTO auth_pins (user_id, pin_hash, pin_set_at) VALUES (?, ?, UTC_TIMESTAMP(6))',
                [$userId, PinCrypto::hash($pin, 'pin')]
            );
            Db::exec(
                'UPDATE invitations SET accepted_at = UTC_TIMESTAMP(6), accepted_by = ? WHERE id = ? AND accepted_at IS NULL',
                [$userId, $invite['id']]
            );
        });
        Audit::log('invitation.accepted', $userId, $invite['organization_id'], 'invitation', $invite['id'], [], $request->ip(), $request->userAgent());
        Session::login($userId);
        return Response::redirect('/dashboard')->cookie(self::LAST_USER, (string) $invite['username'], 31536000);
    }

    public static function uploadMedia(Request $request, array $params = []): Response
    {
        $session = Session::current();
        if ($denied = self::master($session)) return $denied;
        $clientId = $request->input('client_id');
        $slug = $request->input('slug');
        $file = $request->file('arquivo');
        if ($file === null || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            return Response::redirect('/projetos/' . rawurlencode($slug) . '?aba=midia&erro=' . rawurlencode('Escolha um arquivo.'));
        }
        if (!Authz::canViewClient($session, $clientId)) return Response::html(self::missing(), 404);
        $original = basename((string) ($file['name'] ?? 'arquivo'));
        $ext = strtolower(pathinfo($original, PATHINFO_EXTENSION));
        $allowed = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'pdf', 'svg', 'mp4', 'zip', 'txt'];
        if (!in_array($ext, $allowed, true)) {
            return Response::redirect('/projetos/' . rawurlencode($slug) . '?aba=midia&erro=' . rawurlencode('Tipo de arquivo não aceito.'));
        }
        $tmp = (string) $file['tmp_name'];
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($tmp) ?: 'application/octet-stream';
        if (str_contains($mime, 'php') || $ext === 'php') {
            return Response::redirect('/projetos/' . rawurlencode($slug) . '?aba=midia&erro=' . rawurlencode('Arquivo recusado.'));
        }
        $id = Db::uuid();
        $relative = $clientId . '/midia/' . $id . '.' . $ext;
        $dir = rtrim(Config::get('STORAGE_DIR'), '/\\') . DIRECTORY_SEPARATOR . $clientId . DIRECTORY_SEPARATOR . 'midia';
        if (!is_dir($dir)) mkdir($dir, 0700, true);
        $dest = $dir . DIRECTORY_SEPARATOR . $id . '.' . $ext;
        if (!move_uploaded_file($tmp, $dest)) {
            return Response::redirect('/projetos/' . rawurlencode($slug) . '?aba=midia&erro=' . rawurlencode('Não foi possível guardar o arquivo.'));
        }
        Db::exec(
            'INSERT INTO media_files (id, organization_id, client_id, category, path, original_name, mime, size_bytes, uploaded_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [$id, $session['organizationId'], $clientId, 'midia', $relative, $original, $mime, filesize($dest), $session['userId']]
        );
        Audit::log('media.uploaded', $session['userId'], $session['organizationId'], 'media', $id, [], $request->ip(), $request->userAgent());
        return Response::redirect('/projetos/' . rawurlencode($slug) . '?aba=midia');
    }

    public static function downloadMedia(Request $request, array $params): Response
    {
        $session = Session::current();
        $row = Db::one('SELECT * FROM media_files WHERE id = ? AND organization_id = ?', [$params['id'] ?? '', $session['organizationId']]);
        if ($row === null || !Authz::canViewClient($session, $row['client_id'])) return Response::html(self::missing(), 404);
        $path = rtrim(Config::get('STORAGE_DIR'), '/\\') . DIRECTORY_SEPARATOR . str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $row['path']);
        $real = realpath($path);
        $root = realpath(Config::get('STORAGE_DIR'));
        if ($real === false || $root === false || !str_starts_with($real, $root) || !is_file($real)) {
            return Response::html(self::missing(), 404);
        }
        return Response::file($real, $row['mime'], $request->query('baixar') === '1' ? $row['original_name'] : null);
    }

    /** @return list<array{username:string,fullName:string,isMaster:bool,hasPin:bool}> */
    private static function loginUsers(): array
    {
        $rows = Db::all(
            "SELECT u.username, u.full_name, m.role, p.pin_hash
             FROM organization_members m
             JOIN users u ON u.id = m.user_id
             LEFT JOIN auth_pins p ON p.user_id = u.id
             WHERE m.status = 'active' AND u.status = 'active' AND u.username IS NOT NULL
             ORDER BY (m.role = 'master') DESC, u.full_name"
        );
        return array_map(static fn (array $row) => [
            'username' => $row['username'],
            'fullName' => $row['full_name'],
            'isMaster' => $row['role'] === 'master',
            'hasPin' => is_string($row['pin_hash']) && $row['pin_hash'] !== '',
        ], $rows);
    }

    /** @return array<string, mixed>|null */
    private static function clientByName(string $orgId, string $name): ?array
    {
        return Db::one('SELECT id, name FROM clients WHERE organization_id = ? AND name = ?', [$orgId, $name]);
    }

    /** @return array<string, mixed>|null */
    private static function openInvite(string $token): ?array
    {
        if ($token === '') return null;
        return Db::one(
            'SELECT * FROM invitations
             WHERE token_hash = ? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP(6)',
            [hash('sha256', $token)]
        );
    }

    /** @param array<string, mixed> $session */
    private static function master(array $session): ?Response
    {
        if ($session['role'] !== 'master') return Response::redirect('/dashboard');
        return null;
    }

    private static function nullable(string $value): ?string
    {
        $value = trim($value);
        return $value === '' ? null : $value;
    }

    private static function back(string $username, string $message): Response
    {
        $q = '/login?u=' . rawurlencode($username) . '&msg=' . rawurlencode($message);
        return Response::redirect($q);
    }

    /** @param array<string, mixed> $session @param array<string, mixed> $data @param array<string, mixed>|null $project */
    private static function app(array $session, string $title, string $template, array $data, ?array $project = null): Response
    {
        $data['session'] = $session;
        $data['project'] = $project;
        return Response::html(self::view('layout/app', [
            'title' => $title,
            'session' => $session,
            'project' => $project,
            'content' => self::view($template, $data),
        ]));
    }

    /** @param array<string, mixed> $data */
    private static function view(string $template, array $data): string
    {
        extract($data, EXTR_SKIP);
        ob_start();
        include __DIR__ . '/Views/' . $template . '.php';
        return (string) ob_get_clean();
    }

    private static function missing(): string
    {
        return '<!doctype html><meta charset="utf-8"><title>Não encontrado</title><p>Página não encontrada.</p>';
    }
}
