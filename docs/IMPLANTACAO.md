# Implantar na Hostinger

O site é PHP. A implantação Git deve usar o repositório
`https://github.com/ledscenter-stack/mkt-center-vault`, branch `main`,
diretório `./`, pasta `public_html`.

1. No hPanel, crie um banco MySQL e anote host, nome, usuário e senha.
2. Publique o repositório `mkt-center-vault`, branch `main`, em `public_html`.
3. Abra `https://acessos.mktcenter.com.br`. Enquanto o config não existir, aparece o
   formulário de instalação. Preencha só os dados do MySQL e confirme.
4. O instalador cria `private/config.local.php`, `private/storage` e `private/sessions`
   ao lado de `public_html`, grava os segredos do cofre e cria as tabelas.
5. A primeira visita após a instalação mostra:
   **Edigar** (`edigar`), **Roberto** (`roberto`) e **Aurélio** (`aurelio`) como administradores,
   e **Vanessa Castelão** (`vanessa`) e **Gabriela Del Vage** (`gabriela`) como visualizadoras.
   Cada uma cria o próprio PIN no primeiro acesso.

Se o instalador não conseguir criar a pasta `private`, crie-a no gerenciador de arquivos
ao lado de `public_html` e tente de novo.
