# Origem Gestão

Sistema web desenvolvido para a **Origem Compostagem**, em Cuiabá/MT, como Projeto Extensionista Integrador de Engenharia de Software do **UNIVAG**.

Concentra contratos, coletas de resíduos orgânicos, pesagens e acompanhamento de leiras. A interface adapta-se a computadores e celulares.

## Estado do projeto

**MVP em homologação.** Esta revisão sincroniza as funcionalidades da versão de testes e prepara a implantação independente em Cloudflare Workers + D1. Inclui a centralização das leiras no servidor. O deploy na conta de destino deve ser concluído e homologado antes do uso diário.

## Funcionalidades

| Módulo | Recursos |
| --- | --- |
| Visão geral | Prioridades, material coletado e estimativa de gases evitados |
| Central de alertas | Contratos, coletas e condições das leiras |
| Leiras | Cadastro, histórico de temperatura e umidade, revolvimento e faixa ideal configurável |
| Coletas | Agendamento, edição, reagendamento e fila por prioridade, com realizadas por filtro |
| Pesagens | Encerramento exclusivo com peso em kg ou motivo de não coleta |
| Contratos e clientes | Cadastro, importação assistida de PDF/DOCX, vigência, emissão, indicadores, arquivamento e restauração |
| Auditoria | Consulta dos eventos registrados e seus detalhes |
| Configurações | Usuários, perfis, permissões e parâmetros administrativos |

### Fluxo operacional

A coleta é agendada e entra na fila. Atrasadas têm prioridade sobre agendadas. A baixa em Pesagens exige peso ou justificativa. O registro encerrado permanece no histórico de Coletas e pesos válidos alimentam os indicadores. A organização é manual, sem Google Maps/Places ou cálculo automático de itinerário.

A estimativa ambiental utiliza `total_kg × 0,40 × 0,77`, com fatores configuráveis. A metodologia e a unidade de equivalência precisam de validação técnica antes de certificações ou declarações ambientais.

## Arquitetura

| Camada | Tecnologia e responsabilidade |
| --- | --- |
| Interface | React 19, TypeScript, Tailwind CSS e componentes Shadcn UI |
| Execução | App Router com Vinext/Vite |
| Backend | APIs no Cloudflare Workers, com validação Zod |
| Acesso aos dados | Drizzle ORM |
| Banco | Cloudflare D1, baseado em SQLite |
| Endereços | ViaCEP consultado pelo backend |

A interface envia requisições às APIs. O servidor verifica sessão e permissão, valida os dados e acessa o D1 por meio do Drizzle. O frontend não acessa o banco diretamente.

### Persistência

| Informação | Armazenamento nesta revisão |
| --- | --- |
| Contratos e dados dos clientes | D1 |
| Coletas e pesagens | D1 |
| Usuários, sessões, perfis e parâmetros administrativos | D1 |
| Leiras, medições, revolvimentos e faixa de temperatura | D1 |
| Histórico contratual e eventos administrativos | D1 |
| Novos eventos de leiras | D1 |
| Reconhecimento de alertas e parte dos registros da interface | Navegador |

Medições e revolvimentos possuem tabelas próprias e não dependem da cópia do pátio no navegador. A interface consulta o servidor ao abrir e periodicamente; não há sincronização instantânea por WebSocket. Os dados de clientes permanecem nos contratos, sem tabela independente de clientes.

Os arquivos PostgreSQL/Supabase são estudos de migração e **não são o banco ativo**. Não representam uma instalação alternativa pronta.

## Segurança e acesso

- Senhas com hash PBKDF2 e salt individual.
- Sessões no servidor, com cookie HttpOnly, Secure e SameSite.
- Controle de acesso por permissões, verificado também nas APIs.
- Troca obrigatória da senha inicial.
- Auditoria independente para operações administrativas e novas operações do pátio.
- Exclusão permanente de contrato restrita à autorização específica e confirmação.

O banco inicial é vazio: não inclui contas de teste nem credenciais fixas. O provisionamento das duas contas oficiais é interativo e privado. O cadastro pela interface mantém a regra de senha inicial baseada no nome e nascimento, com troca obrigatória.

## Contratos

Importação assistida lê PDFs com texto e DOCX, sem serviço externo de IA. Campos ausentes exigem revisão e digitalizações precisam de OCR prévio.

A emissão usa prévia A4 e impressão nativa do navegador para salvar PDF. Não inclui assinatura eletrônica. Textos por extenso precisam ser preenchidos/revisados; conversão automática não está implementada. Dados oficiais da contratada são configurados privadamente antes da emissão.

## Estrutura do código

| Diretório/arquivo | Responsabilidade |
| --- | --- |
| `app/page.tsx` | Interface e coordenação dos módulos |
| `app/api/` | APIs de acesso, contratos, operações, pátio e configurações |
| `components/` | Componentes de interface |
| `lib/` | Regras de negócio e validações |
| `db/schema.ts` | Tabelas do D1 |
| `drizzle/` | Migração consolidada para banco novo |
| `scripts/` | Configuração, deploy e provisionamento |
| `tests/` | Testes automatizados |
| `docs/` | Documentação técnica |

## Executar e verificar

Requer Node.js 22.13 ou superior, npm e Git. Node.js 24 é indicado para executar também os testes que utilizam SQLite nativo.

```bash
git clone https://github.com/Jottazzzz/origem-gestao.git
cd origem-gestao
npm ci
npm run build
node --test tests/*.test.mjs
```

Para desenvolvimento com autenticação, prepare o banco e os usuários locais conforme [o guia de implantação](docs/cloudflare-producao.md) e execute `npm run dev`.

| Comando | Função |
| --- | --- |
| `npm run build` | Compilar para desenvolvimento/verificação |
| `npm run build:cloudflare` | Compilar e validar a configuração do destino |
| `npm run deploy:cloudflare` | Aplicar migrações no D1 remoto e publicar |
| `npm run db:provision -- --remote` | Criar acessos iniciais em terminal privado |
| `npm test` | Build e testes |
| `npm run db:generate` | Gerar migração de esquema, sem aplicá-la |

## Publicação independente

O procedimento completo, campos do painel, criação das contas e testes estão em **[Implantação na Cloudflare](docs/cloudflare-producao.md)**.

**A migração consolidada é exclusiva para banco novo.** Não a aplique sobre o banco do ambiente anterior. Não há importação automática dos dados ou senhas do site de testes.

`.env.example` documenta os nomes das variáveis sem segredos. Não publique senhas, tokens, documentos de clientes ou cópias de produção. O Database ID é um identificador de infraestrutura e não concede acesso por si só.

## Evoluções previstas

- Homologar a implantação independente com a equipe em dois dispositivos.
- Definir backups, recuperação e rotina de monitoramento.
- Centralizar o reconhecimento de alertas e os eventos que ainda são locais.
- Ampliar testes de importação de documentos e validar a metodologia ambiental.
- Reduzir o tamanho dos bundles e melhorar a organização da interface principal.

## Equipe

Projeto Extensionista Integrador — Engenharia de Software, **UNIVAG**.

- Arthur Floriano
- Bryan Celen
- Gustavo Deres
- João Vitor de Oliveira
- Vitor Albieri

**Empresa parceira:** Origem Compostagem — Cuiabá/MT.
