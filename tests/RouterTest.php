<?php
declare(strict_types=1);

use App\Http\Request;
use App\Http\Response;
use App\Router;

function test_router_matches_param(): void
{
    $router = new Router();
    $got = null;
    $router->get('/projetos/{slug}', function (Request $r, array $params) use (&$got) {
        $got = $params;
        return Response::html('ok');
    });
    $res = $router->dispatch(Request::fake('GET', '/projetos/radio'));
    assert_same(['slug' => 'radio'], $got);
    assert_same(200, $res->status);
}

function test_router_404(): void
{
    $router = new Router();
    $router->get('/dashboard', fn () => Response::html('ok'));
    assert_same(404, $router->dispatch(Request::fake('GET', '/nao-existe'))->status);
}

function test_router_method_not_allowed_is_404(): void
{
    $router = new Router();
    $router->get('/dashboard', fn () => Response::html('ok'));
    assert_same(404, $router->dispatch(Request::fake('POST', '/dashboard'))->status);
}

function test_router_param_does_not_cross_slash(): void
{
    $router = new Router();
    $router->get('/midia/{id}', fn () => Response::html('ok'));
    assert_same(404, $router->dispatch(Request::fake('GET', '/midia/a/b'))->status);
}

function test_router_ignores_query_and_trailing_slash(): void
{
    $router = new Router();
    $router->get('/dashboard', fn () => Response::html('ok'));
    assert_same(200, $router->dispatch(Request::fake('GET', '/dashboard/?x=1'))->status);
}
