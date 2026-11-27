# Origem Gestão

Sistema web de apoio à gestão da **Origem Compostagem**, em Cuiabá/MT, desenvolvido como projeto extensionista do curso de Engenharia de Software do **UNIVAG**.

A aplicação reúne o acompanhamento de contratos, coletas de resíduos orgânicos e leiras de compostagem, com indicadores e controle de acesso por permissões.

## Situação do projeto

**Estágio:** MVP em validação com a empresa parceira.  
**Documentação revisada em:** 27 de novembro de 2026.

> **Versão publicada e código deste repositório:** a aplicação publicada recebeu evoluções que ainda não foram sincronizadas integralmente com este GitHub. As funcionalidades atuais são descritas abaixo, com essa distinção explícita. Clonar a branch principal não reproduz, neste momento, todos os recursos da versão publicada.

O repositório ainda contém uma implementação anterior de acesso por papéis, com contratos no D1 e módulos operacionais locais. A versão publicada já centraliza coletas e pesagens no D1 e inclui gestão de perfis, permissões e parâmetros administrativos.

## Contexto e objetivo

O levantamento com a empresa identificou controles separados para a programação de coletas, acompanhamento esporádico das leiras e gestão manual das vigências contratuais.

O projeto busca concentrar essas informações em uma interface acessível pelo computador e pelo celular, facilitando a consulta de prioridades e o registro das atividades realizadas.

## Funcionalidades da versão publicada

| Módulo | Principais recursos |
| --- | --- |
| Visão geral | Indicadores de material coletado, estimativa de gases evitados e prioridades operacionais. |
| Central de alertas | Avisos relacionados a contratos, coletas e condições das leiras. |
| Leiras | Cadastro, medições de temperatura e umidade, histórico individual, revolvimento e faixa ideal configurável. |
| Coletas | Agendamento, edição, reagendamento e fila por prioridade. Realizadas aparecem mediante filtro específico. |
| Pesagens | Encerramento da coleta com peso em kg ou justificativa de não coleta. |
| Contratos e clientes | Cadastro, importação assistida de PDF/DOCX, vigências, indicadores por cliente, emissão do contrato, arquivamento, restauração e exclusão permanente autorizada. |
| Auditoria | Consulta de eventos e detalhamento das alterações registradas. |
| Configurações | Usuários, perfis, permissões, dados da contratada, parâmetros ambientais, prazos e motivos de não coleta. |

### Fluxo de coletas e pesagens

1. O responsável agenda a coleta e informa cliente, endereço e data.
2. A fila prioriza as coletas atrasadas e, depois, as agendadas.
3. A baixa ocorre na tela de Pesagens, com peso ou justificativa.
4. Após o encerramento, o registro sai da fila de baixa e permanece disponível no histórico de Coletas.
5. Pesos válidos das coletas realizadas alimentam os indicadores gerais e individuais.

A organização das coletas é manual. Não há integração ativa com Google Maps/Places nem cálculo automático de itinerários.

### Indicadores ambientais

A versão publicada soma os pesos válidos das coletas realizadas com êxito e aplica os parâmetros configurados:

```text
Estimativa de gases evitados = total coletado em kg × 0,40 × 0,77
```

Os fatores são editáveis. O resultado é uma **estimativa operacional**, cuja metodologia ambiental e unidade de equivalência precisam de validação técnica antes de utilização em certificações ou declarações ambientais.

## Arquitetura da versão publicada

A aplicação utiliza uma arquitetura em camadas, com interface e APIs no mesmo projeto.

| Camada | Responsabilidade | Tecnologias |
| --- | --- | --- |
| Interface | Navegação, formulários, consultas e apresentação dos dados | React, TypeScript, Tailwind CSS e componentes Shadcn UI |
| Execução e ferramentas | Estrutura de páginas e APIs, desenvolvimento e build | App Router com Vinext/Vite |
| Backend | Autenticação, autorização, validação e operações de dados | Cloudflare Workers e Zod |
| Acesso ao banco | Consultas e mapeamento das tabelas | Drizzle ORM |
| Persistência centralizada | Registros compartilhados pela aplicação | Cloudflare D1, baseado em SQLite |
| Persistência local | Dados do pátio ainda não migrados | localStorage do navegador |
| Serviço externo | Sugestão de endereço por CEP | ViaCEP, consultado pelo backend |

**Fluxo de uma operação no servidor:** a interface envia uma requisição à API, que verifica a sessão e as permissões, valida os dados e acessa o D1 pelo Drizzle. A resposta retorna à interface. O navegador não acessa o D1 diretamente.

### Onde os dados ficam salvos

| Conjunto de dados | Versão publicada | Código anterior disponível neste GitHub |
| --- | --- | --- |
| Usuários, sessões e contratos | Cloudflare D1 | Cloudflare D1 |
| Histórico dos contratos | Cloudflare D1 | Cloudflare D1 |
| Coletas e pesagens | Cloudflare D1 | Armazenamento local |
| Perfis, permissões e parâmetros administrativos | Cloudflare D1 | Estrutura anterior, sem todos os recursos atuais |
| Leiras, medições e revolvimento | Armazenamento local | Armazenamento local |
| Auditoria | Eventos do servidor no D1 e registros locais | Eventos contratuais no D1 e registros locais |

Os dados locais pertencem ao navegador e não sincronizam automaticamente entre dispositivos. Limpar os dados do navegador pode removê-los. A centralização do módulo de leiras é uma prioridade de evolução.

Os dados cadastrais dos clientes são mantidos nos registros de contratos; a estrutura atual não utiliza uma tabela independente de clientes.

### PostgreSQL e Supabase

Os diretórios `supabase/`, `drizzle-postgres/` e o arquivo `db/schema.postgres.ts` representam estudos para uma migração futura. **Não são a persistência ativa da aplicação publicada.**

Esses arquivos precisam ser revisados e adequados ao esquema completo antes de qualquer migração. Consulte [as anotações sobre PostgreSQL](docs/postgres-migration.md) como material de estudo, não como garantia de implantação pronta.

## Acesso e permissões

Na versão publicada, o acesso depende de sessão autenticada e permissões associadas ao perfil. As autorizações governam a navegação e as operações administrativas, com verificações também nas APIs dos módulos persistidos no servidor.

- Senhas são armazenadas como hashes com salt, utilizando PBKDF2.
- A sessão utiliza cookie HttpOnly e registro no servidor.
- Novos usuários e redefinições administrativas exigem troca da senha inicial no próximo acesso.
- Alterações de usuários, perfis e permissões geram eventos de auditoria.
- A exclusão permanente de contratos exige autorização específica, contrato arquivado e confirmação explícita.

As permissões efetivas dependem da configuração do perfil. Não utilize nomes de perfis como substitutos da verificação de autorização.

Os controles de interface sobre dados locais não oferecem a mesma proteção de operações validadas no servidor. A migração do pátio também permitirá centralizar sua autorização e rastreabilidade.

## Contratos e documentos

Na versão publicada, o cadastro reúne dados do contratante, representante legal, sede, endereço da coleta, recipientes, valores e vigência.

A importação de PDF/DOCX auxilia o preenchimento e exige revisão humana. PDFs digitalizados sem texto precisam de OCR prévio. Campos ausentes ou ambíguos devem ser completados no formulário.

A emissão utiliza o modelo fornecido pela empresa, com validação dos campos obrigatórios e visualização para impressão em A4. O arquivo PDF é obtido pelo comando nativo de impressão do navegador.

- O sistema não realiza assinatura eletrônica do documento.
- Valores por extenso devem ser revisados; a conversão automática de números para extenso não está implementada.
- Cabeçalhos, rodapés e paginação final dependem das opções do navegador.
- A importação lê o documento para preenchimento assistido e não utiliza um serviço externo de IA.

## Organização do código

| Caminho | Responsabilidade |
| --- | --- |
| `app/page.tsx` | Interface principal e coordenação dos módulos operacionais |
| `app/api/` | Rotas de API |
| `components/` | Componentes da interface |
| `components/contracts/` | Cadastro e consulta de contratos |
| `lib/` | Regras de negócio, validações e autenticação |
| `db/schema.ts` | Definição das tabelas D1 |
| `db/index.ts` | Acesso ao banco pelo Drizzle |
| `drizzle/` | Migrações D1 |
| `tests/` | Testes automatizados |
| `scripts/` | Comandos auxiliares de desenvolvimento e build |
| `docs/` | Documentação técnica |
| `supabase/` e `drizzle-postgres/` | Estudos de migração, sem uso ativo na aplicação publicada |

As rotas, tabelas e componentes das evoluções mais recentes dependem da sincronização do código publicado com este repositório.

## Desenvolvimento local

### Pré-requisitos

- Node.js **22.13 ou superior** e npm.
- Git.
- Ambiente capaz de executar os scripts Bash do projeto; no Windows, utilize WSL.
- Para as funcionalidades do servidor: ambiente Cloudflare com binding D1 `DB`, migrações e acesso inicial provisionado conforme a revisão utilizada.

### Instalação

```bash
git clone https://github.com/Jottazzzz/origem-gestao.git
cd origem-gestao
npm ci
npm run dev
```

Abra o endereço informado pelo terminal.

> A instalação das dependências não configura automaticamente o banco, suas migrações ou as credenciais. Sem essa preparação, as operações autenticadas podem falhar. Dados do ambiente publicado não são copiados para o desenvolvimento local.

### Verificações

```bash
# Gerar o build
npm run build

# Executar os testes após o build
node --test tests/*.test.mjs

# Executar build e testes em sequência
npm test

# Análise estática
npm run lint
```

A quantidade e a cobertura dos testes dependem da revisão do código utilizada. A validação deve incluir os fluxos reais e as permissões, além da execução automatizada.

### Banco e implantação

- O esquema D1 está em `db/schema.ts`, com migrações em `drizzle/`.
- `npm run db:generate` gera arquivos de migração; não equivale a aplicá-los no ambiente.
- Prepare o binding `DB` e aplique as migrações no banco de destino de forma controlada.
- O provisionamento de acesso inicial deve corresponder à versão implantada. A revisão antiga deste GitHub e a versão publicada têm fluxos diferentes; não reutilize instruções antigas de bootstrap sem conferir o código.
- Uma implantação independente exige revisar a configuração de hospedagem e os bindings. Clonar o repositório não cria automaticamente uma infraestrutura Cloudflare.

## Configuração e dados sensíveis

O arquivo `.env.example` serve apenas como referência de nomes de variáveis, sem credenciais reais. `DATABASE_URL` está relacionada ao estudo de PostgreSQL e não substitui o binding D1 da aplicação ativa.

Não versione senhas, tokens, arquivos `.env` reais, documentos de clientes, cópias de produção ou dados pessoais. Utilize dados sintéticos em testes e demonstrações. A configuração de segredos deve ocorrer no ambiente de execução.

## Limitações e próximos passos

| Situação atual | Evolução prevista |
| --- | --- |
| GitHub contém uma revisão anterior à versão publicada | Sincronizar o código completo, suas migrações e testes |
| Leiras e medições dependem do navegador | Migrar o pátio e seu histórico para persistência centralizada |
| Importação depende do texto e do layout do documento | Ampliar os casos de teste e melhorar a identificação dos campos |
| Indicadores ambientais utilizam fatores configuráveis | Validar a metodologia com profissional responsável |
| Implantação depende de preparação específica do ambiente | Documentar e validar uma instalação independente reproduzível |
| Operação ainda em homologação | Validar com a equipe, definir backups e testar recuperação |

## Equipe

Projeto Extensionista Integrador — Engenharia de Software, **UNIVAG**.

- Arthur Floriano
- Bryan Celen
- Gustavo Deres
- João Vitor de Oliveira
- Vitor Albieri

**Empresa parceira:** Origem Compostagem — Cuiabá/MT.
