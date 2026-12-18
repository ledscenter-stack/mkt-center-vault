<?php
declare(strict_types=1);

namespace App\Http;

final class Request
{
    /**
     * @param array<string, mixed> $query
     * @param array<string, mixed> $body
     * @param array<string, mixed> $files
     * @param array<string, string> $headers  nomes em minúsculas
     * @param array<string, string> $cookies
     */
    public function __construct(
        private string $method,
        private string $path,
        private array $query = [],
        private array $body = [],
        private array $files = [],
        private array $headers = [],
        private array $cookies = [],
        private string $remoteAddr = '127.0.0.1',
    ) {}

    public static function fromGlobals(): self
    {
        $headers = [];
        foreach ($_SERVER as $k => $v) {
            if (str_starts_with($k, 'HTTP_')) $headers[strtolower(str_replace('_', '-', substr($k, 5)))] = (string) $v;
        }
        if (isset($_SERVER['CONTENT_TYPE'])) $headers['content-type'] = (string) $_SERVER['CONTENT_TYPE'];
        return new self(
            strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')),
            (string) ($_SERVER['REQUEST_URI'] ?? '/'),
            $_GET,
            $_POST,
            $_FILES,
            $headers,
            $_COOKIE,
            (string) ($_SERVER['REMOTE_ADDR'] ?? ''),
        );
    }

    /** @param array<string, mixed> $body @param array<string, string> $headers */
    public static function fake(string $method, string $uri, array $body = [], array $headers = [], array $files = [], array $cookies = [], string $ip = '127.0.0.1'): self
    {
        $query = [];
        $qs = parse_url($uri, PHP_URL_QUERY);
        if (is_string($qs)) parse_str($qs, $query);
        return new self(strtoupper($method), $uri, $query, $body, $files, array_change_key_case($headers), $cookies, $ip);
    }

    public function method(): string
    {
        return $this->method;
    }

    /** Caminho sem query string e sem barra final (exceto "/"). */
    public function path(): string
    {
        $path = (string) (parse_url($this->path, PHP_URL_PATH) ?? '/');
        $path = rawurldecode($path);
        return $path === '/' ? '/' : (rtrim($path, '/') ?: '/');
    }

    public function query(string $key, ?string $default = null): ?string
    {
        $v = $this->query[$key] ?? $default;
        return is_string($v) ? $v : $default;
    }

    public function input(string $key, string $default = ''): string
    {
        $v = $this->body[$key] ?? $default;
        return is_string($v) ? $v : $default;
    }

    /** @return array<string, mixed> */
    public function all(): array
    {
        return $this->body;
    }

    /** @return array<string, mixed>|null */
    public function file(string $key): ?array
    {
        $f = $this->files[$key] ?? null;
        return is_array($f) ? $f : null;
    }

    public function header(string $name): ?string
    {
        return $this->headers[strtolower($name)] ?? null;
    }

    public function cookie(string $name): ?string
    {
        return $this->cookies[$name] ?? null;
    }

    public function ip(): string
    {
        $fwd = $this->header('x-forwarded-for');
        if ($fwd) {
            $first = trim(explode(',', $fwd)[0]);
            if (filter_var($first, FILTER_VALIDATE_IP)) return $first;
        }
        return $this->remoteAddr;
    }

    public function userAgent(): string
    {
        return mb_substr($this->header('user-agent') ?? '', 0, 400);
    }

    public function wantsJson(): bool
    {
        return str_contains($this->header('accept') ?? '', 'application/json');
    }
}
