<?php
declare(strict_types=1);

namespace App;

use App\Http\Request;
use App\Http\Response;

final class Router
{
    /** @var list<array{string, string, callable}> */
    private array $routes = [];
    /** @var callable|null */
    private $notFound = null;

    public function get(string $pattern, callable $handler): void
    {
        $this->routes[] = ['GET', $pattern, $handler];
    }

    public function post(string $pattern, callable $handler): void
    {
        $this->routes[] = ['POST', $pattern, $handler];
    }

    public function onNotFound(callable $handler): void
    {
        $this->notFound = $handler;
    }

    public function dispatch(Request $request): Response
    {
        $path = $request->path();
        foreach ($this->routes as [$method, $pattern, $handler]) {
            if ($method !== $request->method() && !($method === 'GET' && $request->method() === 'HEAD')) continue;
            $params = self::match($pattern, $path);
            if ($params !== null) return $handler($request, $params);
        }
        return $this->notFound ? ($this->notFound)($request) : Response::html('Página não encontrada', 404);
    }

    /** @return array<string, string>|null */
    private static function match(string $pattern, string $path): ?array
    {
        $regex = '#^' . preg_replace('#\\\\\{([a-zA-Z]+)\\\\\}#', '(?P<$1>[^/]+)', preg_quote($pattern, '#')) . '$#u';
        if (!preg_match($regex, $path, $m)) return null;
        return array_filter($m, 'is_string', ARRAY_FILTER_USE_KEY);
    }
}
