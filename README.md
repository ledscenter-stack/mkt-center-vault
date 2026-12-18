# Segurança Web MKTCenter

Cofre em PHP e MySQL para a Hostinger. O login é por nome e PIN.

Administradores mestres criados na primeira visita, cada um com o próprio PIN no primeiro acesso:

- Edigar (`edigar`)
- Roberto (`roberto`)
- Aurélio (`aurelio`)

Também entram como visualizadoras, com acesso aos três projetos:

- Vanessa Castelão (`vanessa`)
- Gabriela Del Vage (`gabriela`)

Como publicar: [docs/IMPLANTACAO.md](docs/IMPLANTACAO.md).

Localmente, com o PHP e o MariaDB de `.dev-tools`:

```powershell
powershell -ExecutionPolicy Bypass -File tools\dev\start.ps1
```

O site abre em http://127.0.0.1:8080.
