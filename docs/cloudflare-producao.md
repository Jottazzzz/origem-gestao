# Implantação independente na Cloudflare

## Destino

- Worker: `origem-gestao`.
- Banco: `origem-gestao-producao`.
- Binding: `DB`.
- UUID informado pelo responsável: `34f920e1-d3ab-44f5-8ebf-1d636c57fbd4`.
- Esse identificador não é uma credencial. A autorização vem da conta Cloudflare.

## No painel Workers & Pages

Conecte o repositório `Jottazzzz/origem-gestao`, branch `main`.

| Campo | Valor |
| --- | --- |
| Project name | `origem-gestao` |
| Build command | `npm run build:cloudflare` |
| Deploy command | `npm run deploy:cloudflare` |
| Preview command | Deixar vazio/desabilitar neste primeiro provisionamento |
| Root directory | Raiz do repositório |

Use Node.js 22.13 ou superior (preferencialmente 24). O comando de deploy aplica as migrações no D1 remoto e publica o Worker. O token de build precisa permitir D1, publicação de Workers e edição de R2 para provisionamento automático. O binding privado `BUCKET` guarda anexos; Wrangler reutiliza o bucket vinculado nas próximas publicações. Para usar um bucket privado existente, informe seu nome em `ORIGEM_R2_BUCKET` no ambiente de build. O R2 precisa estar habilitado na conta. Não coloque tokens no código.

A configuração final é emitida em `dist/server/wrangler.json`. Os scripts ajustam o caminho das migrações relativo a essa saída. Não use simplesmente `wrangler deploy` com configurações antigas do ambiente de testes.

**A migração inicial consolidada é somente para banco novo e vazio.** No banco de produção já inicializado, o deploy aplica somente migrações pendentes de forma incremental. Não execute o antigo reset de testes em produção. Nenhuma cópia de dados do antigo ambiente é feita automaticamente.

## Primeiro acesso: duas contas oficiais

As migrações não incluem usuários, hashes ou senhas. Após o deploy, prepare os acessos em um terminal privado (Node.js e npm instalados):

```bash
git clone https://github.com/Jottazzzz/origem-gestao.git
cd origem-gestao
npm ci
npx wrangler login
npm run build:cloudflare
npm run db:provision -- --remote
```

O navegador pedirá autorização para sua conta Cloudflare. O script recusa execução se já houver usuários. Confirme `CRIAR`, informe o nome de exibição de cada conta e escolha duas senhas temporárias fortes. Elas são digitadas sem exibição e não vão para o GitHub. Os logins criados são `suporte` e `yasmin`, com os perfis Suporte e Administrador. A troca é obrigatória no primeiro acesso. Não utilize `admin/admin`.

A senha temporária do provisionamento inicial é definida pelo implantador. Para novos usuários cadastrados pela interface e redefinições administrativas, permanece a regra do nome + nascimento, com troca obrigatória.

Se o acesso remoto ao D1 falhar, confira se o login Wrangler usa a mesma conta em que o UUID foi criado. Não informe senha ou token em mensagens.

## Configuração antes de emitir contratos

Entre com Suporte ou Administrador e preencha Configurações > Dados da Contratada e Padrões de Contrato. O repositório não contém CPF real da representante nem dados bancários reais. A emissão fica bloqueada enquanto esses campos permanecem com valores de exemplo.

## Homologação

1. Trocar a senha inicial das duas contas.
2. Cadastrar uma leira sem medição e registrar duas medições, depois um revolvimento.
3. Consultar os mesmos registros em outro navegador/dispositivo.
4. Conferir os eventos do pátio na Auditoria.
5. Criar um contrato e agendar uma coleta para ele.
6. Encerrar a coleta em Pesagens e conferir o histórico e os indicadores.
7. Verificar as restrições de acesso de um perfil reduzido.
8. Conferir impressão A4 e dados da contratada antes de assinar.
9. Definir backup/exportação e testar a recuperação antes de adotar uso diário.

Leiras novas, leituras, revolvimentos e regra de temperatura ficam no D1. Os dados locais do endereço antigo não são transferidos por trocar a hospedagem. Se houver dados reais antigos, preserve-os e planeje a importação antes de limpar o navegador.

## Desenvolvimento local

O build usa emulador local, sem escrever no D1 remoto. Para criar as tabelas locais:

```bash
npm run build
npx wrangler d1 migrations apply DB --local --config dist/server/wrangler.json
npm run db:provision -- --local
npm run dev
```

Não acrescente `--remote` a comandos de teste. O UUID pode ser substituído no build por `ORIGEM_D1_DATABASE_ID` para outro ambiente.

## Limites conhecidos

- Reconhecimento de alertas e alguns eventos antigos da interface ainda usam armazenamento local; eventos de leiras novos são gravados no servidor.
- O provisionamento automático de usuários precisa de terminal privado, não ocorre ao abrir a página de login.
- A implantação remota e as permissões da conta só podem ser confirmadas após executar o primeiro build na conta de destino.
- Google Maps/Places não é utilizado. ViaCEP auxilia os endereços.
