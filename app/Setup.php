<?php
declare(strict_types=1);

namespace App;

use App\Http\Request;
use App\Http\Response;
use PDO;
use Throwable;

/**
 * Instalação única na Hostinger: grava private/config.local.php fora do public_html.
 * Só funciona enquanto o arquivo ainda não existe.
 */
final class Setup
{
    public static function handle(string $webRoot, Request $request): Response
    {
        if (self::alreadyInstalled($webRoot)) {
            return Response::redirect('/login');
        }

        $error = null;
        if ($request->method() === 'POST') {
            try {
                self::install($webRoot, $request);
                return Response::redirect('/login');
            } catch (Throwable $e) {
                $error = $e->getMessage();
            }
        }

        return Response::html(self::form($error), $error ? 400 : 200);
    }

    private static function alreadyInstalled(string $webRoot): bool
    {
        try {
            Config::locate($webRoot);
            return true;
        } catch (Throwable) {
            return false;
        }
    }

    private static function install(string $webRoot, Request $request): void
    {
        $dbHost = trim($request->input('db_host', 'localhost')) ?: 'localhost';
        $dbPort = trim($request->input('db_port', '3306')) ?: '3306';
        $dbName = trim($request->input('db_name'));
        $dbUser = trim($request->input('db_user'));
        $dbPass = $request->input('db_pass');
        $appUrl = rtrim(trim($request->input('app_url', 'https://acessos.mktcenter.com.br')), '/');

        if ($dbName === '' || $dbUser === '') {
            throw new \RuntimeException('Informe o nome do banco e o usuário MySQL da Hostinger.');
        }
        if ($appUrl === '' || !preg_match('#^https?://#', $appUrl)) {
            throw new \RuntimeException('Informe a URL completa do site, começando com https://');
        }

        self::probeDatabase($dbHost, $dbPort, $dbName, $dbUser, $dbPass);

        $parent = dirname($webRoot);
        $private = $parent . DIRECTORY_SEPARATOR . 'private';
        if (!self::ensureDir($private)) {
            // Fallback Hostinger: pasta private dentro do public_html (bloqueada por .htaccess).
            $private = $webRoot . DIRECTORY_SEPARATOR . 'private';
            if (!self::ensureDir($private)) {
                throw new \RuntimeException('Não foi possível criar a pasta private. Crie-a no gerenciador de arquivos e tente de novo.');
            }
            $deny = $private . DIRECTORY_SEPARATOR . '.htaccess';
            if (!is_file($deny)) {
                file_put_contents($deny, "Require all denied\n");
            }
        }
        $storage = $private . DIRECTORY_SEPARATOR . 'storage';
        $sessions = $private . DIRECTORY_SEPARATOR . 'sessions';
        foreach ([$storage, $sessions] as $dir) {
            if (!self::ensureDir($dir)) {
                throw new \RuntimeException("Não foi possível criar a pasta $dir.");
            }
            $deny = $dir . DIRECTORY_SEPARATOR . '.htaccess';
            if (!is_file($deny)) {
                file_put_contents($deny, "Require all denied\n");
            }
        }

        $pepper = rtrim(strtr(base64_encode(random_bytes(48)), '+/', '-_'), '=');
        $vaultKey = '2:' . base64_encode(random_bytes(32));
        $configPath = $private . DIRECTORY_SEPARATOR . 'config.local.php';
        $php = "<?php\n"
            . "// Gerado pela instalação. Não versionar.\n"
            . "return [\n"
            . "    'APP_URL' => " . var_export($appUrl, true) . ",\n"
            . "    'DB_HOST' => " . var_export($dbHost, true) . ",\n"
            . "    'DB_PORT' => " . var_export($dbPort, true) . ",\n"
            . "    'DB_NAME' => " . var_export($dbName, true) . ",\n"
            . "    'DB_USER' => " . var_export($dbUser, true) . ",\n"
            . "    'DB_PASS' => " . var_export($dbPass, true) . ",\n"
            . "    'AUTH_PEPPER' => " . var_export($pepper, true) . ",\n"
            . "    'VAULT_KEYS' => " . var_export($vaultKey, true) . ",\n"
            . "    'STORAGE_DIR' => " . var_export(str_replace('\\', '/', $storage), true) . ",\n"
            . "    'SESSION_DIR' => " . var_export(str_replace('\\', '/', $sessions), true) . ",\n"
            . "];\n";

        if (file_put_contents($configPath, $php) === false) {
            throw new \RuntimeException('Não foi possível gravar private/config.local.php. Confira a permissão de escrita da pasta private.');
        }
        @chmod($configPath, 0600);
    }

    private static function ensureDir(string $dir): bool
    {
        if (is_dir($dir)) return true;
        return @mkdir($dir, 0700, true) || is_dir($dir);
    }

    private static function probeDatabase(string $host, string $port, string $name, string $user, string $pass): void
    {
        try {
            $pdo = new PDO(
                sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name),
                $user,
                $pass,
                [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 8]
            );
            $pdo->query('SELECT 1');
        } catch (Throwable $e) {
            throw new \RuntimeException('Não conectou no MySQL: ' . $e->getMessage());
        }
    }

    private static function form(?string $error): string
    {
        $err = $error ? '<p style="background:#fff4f4;color:#9b1c1c;padding:12px;border-radius:12px">' . htmlspecialchars($error, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '</p>' : '';
        return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            . '<title>Instalar · Segurança Web MKTCenter</title>'
            . '<body style="font-family:Segoe UI,sans-serif;max-width:28rem;margin:3rem auto;padding:0 1rem;background:#f4f7fb;color:#142033">'
            . '<div style="background:#fff;border-radius:20px;padding:24px;box-shadow:0 12px 40px #0b2a6f1a">'
            . '<h1 style="margin-top:0">Instalar o cofre</h1>'
            . '<p>A publicação no GitHub já está ok. Preencha o banco MySQL da Hostinger (hPanel → Bancos de dados MySQL). Os segredos do cofre já vão embutidos.</p>'
            . $err
            . '<form method="post" style="display:grid;gap:12px">'
            . '<label>URL do site<input name="app_url" value="https://acessos.mktcenter.com.br" required style="width:100%;padding:10px;border-radius:10px;border:1px solid #d5dde8"></label>'
            . '<label>Host do banco<input name="db_host" value="localhost" required style="width:100%;padding:10px;border-radius:10px;border:1px solid #d5dde8"></label>'
            . '<label>Porta<input name="db_port" value="3306" required style="width:100%;padding:10px;border-radius:10px;border:1px solid #d5dde8"></label>'
            . '<label>Nome do banco<input name="db_name" required autocomplete="off" style="width:100%;padding:10px;border-radius:10px;border:1px solid #d5dde8"></label>'
            . '<label>Usuário do banco<input name="db_user" required autocomplete="off" style="width:100%;padding:10px;border-radius:10px;border:1px solid #d5dde8"></label>'
            . '<label>Senha do banco<input name="db_pass" type="password" autocomplete="new-password" style="width:100%;padding:10px;border-radius:10px;border:1px solid #d5dde8"></label>'
            . '<button type="submit" style="padding:12px;border:0;border-radius:12px;background:#1e5fd8;color:#fff;font-weight:600;cursor:pointer">Criar configuração e continuar</button>'
            . '</form></div></body></html>';
    }
}
