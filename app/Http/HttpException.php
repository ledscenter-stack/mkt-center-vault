<?php
declare(strict_types=1);

namespace App\Http;

final class HttpException extends \RuntimeException
{
    public function __construct(public int $status = 403, string $message = 'Acesso negado')
    {
        parent::__construct($message, $status);
    }
}
