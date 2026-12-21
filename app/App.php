<?php
declare(strict_types=1);

namespace App;

use App\Http\HttpException;
use App\Http\Request;
use App\Http\Response;
use App\Security\Csrf;
use App\Security\Headers;
use App\Security\Session;
use RuntimeException;
use Throwable;

final class App
{
    public static function run(string $webRoot): void
    {
        $request = Request::fromGlobals();
        try {
            try {
                Config::load(Config::locate($webRoot));
            } catch (RuntimeException $e) {
                if (str_contains($e->getMessage(), 'config.local.php')) {
                    $response = Setup::handle($webRoot, $request);
                    $response->header('X-Content-Type-Options', 'nosniff');
                    $response->header('X-Frame-Options', 'DENY');
                    $response->header('Referrer-Policy', 'no-referrer');
                    $response->header('X-Robots-Tag', 'noindex, nofollow');
                    $response->send();
                    return;
                }
                throw $e;
            }
            Session::start();
            Migrator::run($webRoot . '/database/migrations');
            Install::ensure();
            RestoreOnce::runIfPending($webRoot);
            $response = self::router()->dispatch($request);
        } catch (HttpException $e) {
            if ($e->status === 403) {
                $response = Response::redirect('/login?msg=' . rawurlencode($e->getMessage()));
            } else {
                $response = Response::html('<p>' . e($e->getMessage()) . '</p>', $e->status);
            }
        } catch (Throwable $e) {
            error_log('[mcv] ' . get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
            $response = Response::html('Ocorreu um erro inesperado. Tente novamente em instantes.', 500);
        }
        self::send($response, Csrf::nonce());
    }

    public static function router(): Router
    {
        $router = new Router();
        $router->get('/', [Site::class, 'home']);
        $router->get('/login', [Site::class, 'loginForm']);
        $router->post('/login/pin', self::post([Site::class, 'loginPin']));
        $router->post('/login/primeiro-acesso', self::post([Site::class, 'firstPin']));
        $router->get('/auth/sair', [Site::class, 'logout']);
        $router->get('/dashboard', self::auth([Site::class, 'dashboard']));
        // Alguns proxies reenviam POST no redirect do login; manda para o GET.
        $router->post('/dashboard', fn () => Response::redirect('/dashboard'));
        $router->get('/projetos/{slug}', self::auth([Site::class, 'project']));
        $router->post('/credenciais', self::auth(self::post([Site::class, 'saveCredential'])));
        $router->post('/credenciais/{id}/revelar', self::auth(self::post([Site::class, 'reveal'])));
        $router->get('/usuarios', self::auth([Site::class, 'users']));
        $router->post('/usuarios/{id}/status', self::auth(self::post([Site::class, 'userStatus'])));
        $router->post('/usuarios/{id}/pin', self::auth(self::post([Site::class, 'resetPin'])));
        $router->get('/convites', self::auth([Site::class, 'invites']));
        $router->post('/convites', self::auth(self::post([Site::class, 'createInvite'])));
        $router->get('/convite/{token}', [Site::class, 'acceptForm']);
        $router->post('/convite/{token}', self::post([Site::class, 'accept']));
        $router->post('/midia', self::auth(self::post([Site::class, 'uploadMedia'])));
        $router->get('/midia/{id}', self::auth([Site::class, 'downloadMedia']));
        return $router;
    }

    private static function post(callable $handler): callable
    {
        return static function (Request $request, array $params) use ($handler) {
            Csrf::check($request);
            return $handler($request, $params);
        };
    }

    private static function auth(callable $handler): callable
    {
        return static function (Request $request, array $params) use ($handler) {
            if (Session::current() === null) return Response::redirect('/login?erro=sem-acesso');
            return $handler($request, $params);
        };
    }

    private static function send(Response $response, string $nonce): void
    {
        Headers::apply($response, $nonce);
        $response->send();
    }

}
