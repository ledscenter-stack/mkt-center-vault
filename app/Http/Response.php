<?php
declare(strict_types=1);

namespace App\Http;

final class Response
{
    /** @var array<string, string> */
    public array $headers = [];
    /** @var list<string> */
    public array $cookies = [];
    /** Arquivo a enviar no lugar do corpo (download/visualização). */
    public ?string $filePath = null;

    public function __construct(public string $body = '', public int $status = 200, array $headers = [])
    {
        $this->headers = $headers;
    }

    public static function html(string $body, int $status = 200): self
    {
        return new self($body, $status, ['Content-Type' => 'text/html; charset=utf-8']);
    }

    public static function redirect(string $location, int $status = 303): self
    {
        return new self('', $status, ['Location' => $location]);
    }

    /** @param array<string, mixed> $data */
    public static function json(array $data, int $status = 200): self
    {
        return new self(json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), $status, ['Content-Type' => 'application/json; charset=utf-8']);
    }

    public static function file(string $path, string $mime, ?string $downloadName = null): self
    {
        $r = new self('', 200, [
            'Content-Type' => $mime,
            'Content-Length' => (string) filesize($path),
            'X-Content-Type-Options' => 'nosniff',
        ]);
        $name = $downloadName ?? basename($path);
        $ascii = preg_replace('/[^A-Za-z0-9._-]/', '_', $name) ?: 'arquivo';
        $r->headers['Content-Disposition'] = ($downloadName !== null ? 'attachment' : 'inline')
            . '; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode($name);
        $r->filePath = $path;
        return $r;
    }

    public function header(string $name, string $value): self
    {
        $this->headers[$name] = $value;
        return $this;
    }

    public function cookie(string $name, string $value, int $maxAge): self
    {
        $secure = !str_starts_with(\App\Config::optional('APP_URL', 'https://'), 'http://');
        $this->cookies[] = rawurlencode($name) . '=' . rawurlencode($value)
            . '; Path=/; Max-Age=' . $maxAge . '; SameSite=Lax' . ($secure ? '; Secure' : '');
        return $this;
    }

    public function send(): void
    {
        http_response_code($this->status);
        foreach ($this->headers as $k => $v) header("$k: $v");
        foreach ($this->cookies as $c) header("Set-Cookie: $c", false);
        if ($this->filePath !== null) {
            readfile($this->filePath);
            return;
        }
        echo $this->body;
    }
}
