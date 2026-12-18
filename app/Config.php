<?php
declare(strict_types=1);

namespace App;

use RuntimeException;

/**
 * Configuração e segredos. Vêm de um arquivo PHP FORA de public_html
 * (config.local.php), nunca do repositório.
 */
final class Config
{
    /** @var array<string, string>|null */
    private static ?array $values = null;

    /** Procura o arquivo: CONFIG_PATH, ../private/config.local.php, ../config.local.php. */
    public static function locate(string $webRoot): string
    {
        $env = getenv('CONFIG_PATH');
        if (is_string($env) && $env !== '') {
            if (is_file($env)) return $env;
            throw new RuntimeException("CONFIG_PATH aponta para arquivo inexistente");
        }
        $parent = dirname($webRoot);
        foreach ([
            "$parent/private/config.local.php",
            "$parent/config.local.php",
            // Hostinger: FTP do subdomínio às vezes só enxerga public_html.
            "$webRoot/private/config.local.php",
        ] as $candidate) {
            if (is_file($candidate)) return $candidate;
        }
        throw new RuntimeException('config.local.php não encontrado fora da pasta pública');
    }

    public static function load(string $path): void
    {
        $values = require $path;
        if (!is_array($values)) throw new RuntimeException('config.local.php deve retornar um array');
        self::$values = array_map(static fn ($v) => (string) $v, $values);
    }

    /** @param array<string, string> $values */
    public static function set(array $values): void
    {
        self::$values = $values;
    }

    public static function get(string $key): string
    {
        $value = self::$values[$key] ?? null;
        if ($value === null || $value === '') throw new RuntimeException("Configuração ausente: $key");
        return $value;
    }

    public static function optional(string $key, string $default = ''): string
    {
        $value = self::$values[$key] ?? '';
        return $value === '' ? $default : $value;
    }

    public static function reset(): void
    {
        self::$values = null;
    }
}
