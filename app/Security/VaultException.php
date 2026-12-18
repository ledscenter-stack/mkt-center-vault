<?php
declare(strict_types=1);

namespace App\Security;

/** Falha ao cifrar/decifrar um segredo do cofre (chave ausente, dado adulterado, formato inválido). */
final class VaultException extends \RuntimeException {}
