# Implantar na Hostinger

O site é PHP. A implantação Git deve usar o repositório
`https://github.com/ledscenter-stack/mkt-center-vault`, branch `main`,
diretório `./`, pasta `public_html`.

1. No hPanel, crie um banco MySQL e anote host, nome, usuário e senha.
2. Fora de `public_html`, crie `private/config.local.php` que retorna um array:

```php
<?php
return [
    'APP_URL' => 'https://acessos.mktcenter.com.br',
    'DB_HOST' => 'localhost',
    'DB_PORT' => '3306',
    'DB_NAME' => 'nome_do_banco',
    'DB_USER' => 'usuario_do_banco',
    'DB_PASS' => 'senha_do_banco',
    'AUTH_PEPPER' => 'cole-um-texto-longo-aleatorio',
    'VAULT_KEYS' => '2:cole-a-chave-em-base64-de-32-bytes',
    'STORAGE_DIR' => '/caminho/absoluto/private/storage',
    'SESSION_DIR' => '/caminho/absoluto/private/sessions',
];
```

3. Crie as pastas `private/storage` e `private/sessions`.
4. Publique de novo. A primeira visita cria as tabelas e as pessoas:
   **Edigar** (`edigar`), **Roberto** (`roberto`) e **Aurélio** (`aurelio`) como administradores,
   e **Vanessa Castelão** (`vanessa`) e **Gabriela Del Vage** (`gabriela`) como visualizadoras.
   Cada uma cria o próprio PIN no primeiro acesso.

Sem o `config.local.php` o endereço mostra a página de configuração, não a lista de pessoas.
A chave `VAULT_KEYS` precisa ser a mesma já usada no cofre, senão as senhas antigas não abrem.
