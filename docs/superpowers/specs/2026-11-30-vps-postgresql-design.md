# Meu Bolso na VPS com Docker e PostgreSQL

## Objetivo e escopo

Executar o Meu Bolso na VPS do proprietário com Docker Compose, com frontend Next.js, backend Node.js independente e PostgreSQL. A instalação começará com um banco vazio. O Supabase atual não tem contas nem lançamentos a preservar.

A primeira entrega será a infraestrutura reproduzível e a adaptação das funcionalidades existentes. A segunda entrega será o cadastro e a manutenção de transações, categorias e orçamentos pela interface. Cartões, faturas, recorrências e importação bancária ficam fora desta migração.

## Abordagens

- **Escolhida: API interna.** Serviços separados para frontend Next.js, API Node.js e PostgreSQL. O servidor do Next.js chama a API pela rede interna. O navegador usa uma única origem HTTPS e os componentes de servidor atuais continuam renderizando as páginas.
- **Alternativa: API acessível pelo navegador.** O proxy reverso rotearia `/api` diretamente ao backend, ampliando a superfície pública. Seria útil para clientes web que precisam chamar a API diretamente. O Meu Bolso já carrega dados no servidor do Next.js.

```mermaid
flowchart LR
    Browser[Navegador] -->|HTTPS| Proxy[Proxy reverso]
    Proxy --> Web[Frontend Next.js]
    Web -->|HTTP interno| API[Backend Node.js]
    API -->|SQL| DB[(PostgreSQL)]
```

## Fronteiras entre serviços

- **Frontend Next.js.** Preserva telas, formulários, gráficos, formatação e navegação. Seus componentes e ações de servidor adaptam a interface às chamadas HTTP internas. As leituras autenticadas ficam fora de caches compartilhados. As páginas privadas redirecionam ao login quando a API responde com sessão inválida. Indisponibilidade da API tem um estado de erro separado.
- **Backend Node.js.** Proposta de implementação com TypeScript e Express. Oferece uma API JSON versionada com endpoints para cadastro, login, logout, sessão e leitura de painel, transações e orçamentos. Valida entradas, controla o acesso, calcula os agregados financeiros e concentra todas as consultas ao banco. O backend é executável e testável independentemente do Next.js.
- **Autenticação.** O backend cria e valida as sessões JWT e deriva o usuário das credenciais da sessão em cada solicitação protegida. O Next.js encaminha o cookie de sessão à API e aplica ao navegador apenas o `Set-Cookie` dessa sessão emitido pela API. O cookie usa `HttpOnly`, `SameSite=Lax` e `Secure` em produção. O navegador envia formulários à origem do frontend. O Next.js não possui a chave de assinatura nem aceita um identificador do navegador como prova de identidade.

## PostgreSQL e segurança

- Usar um pool PostgreSQL exclusivo do servidor, configurado por `DATABASE_URL`. Usar parâmetros SQL para valores e manter os filtros de proprietário associados à sessão autenticada.
- Conservar a semântica de datas e valores monetários na API. Exibir falhas de consulta de modo distinto de saldo zero ou ausência de registros.
- Criar migrações SQL versionadas para contas, categorias, transações e orçamentos, sem depender de `auth.users`, extensões do Supabase ou comandos de truncamento. Garantir no banco que uma categoria referenciada pertence ao proprietário do lançamento ou orçamento.
- Usar papéis distintos para migrações e para o backend em execução. Aplicar migrações com uma tarefa explícita do Compose que reutiliza a imagem do backend, com credenciais específicas. Executar a tarefa antes de iniciar a versão nova.
- Revisar os alertas das dependências de produção dos dois serviços e atualizar os pacotes afetados conforme a auditoria. Validar a proteção das rotas após mover a autenticação para o backend.

## Operação na VPS

- Criar imagens de produção separadas para frontend e backend, com build em estágios e processos sem privilégios administrativos. Configurar verificações de saúde e volume nomeado para os dados do PostgreSQL.
- Separar a rede de comunicação frontend–backend da rede backend–PostgreSQL. API e PostgreSQL ficam sem portas publicadas no host. Por padrão, o Compose publica somente o frontend em uma porta configurável no endereço local da VPS para o proxy reverso HTTPS. Para proxy em Docker, documentar como conectar o frontend à rede do proxy. Domínio, porta efetiva e TLS ficam para a publicação.
- Documentar variáveis, instalação limpa, atualização, backup e restauração. O frontend recebe o endereço interno da API. Credenciais de banco e `SESSION_SECRET` ficam nos serviços que as usam, fora do Git e das imagens. O segredo da sessão deve persistir entre atualizações.
- A entrega inicial é a preparação e validação do repositório. A publicação real depende do acesso à VPS e da configuração do proxy de entrada.

## Critérios de aceitação

- A instalação com banco descartável e vazio aplica as migrações. Repetir a etapa de migração preserva os registros já inseridos.
- Cadastro, entrada e saída funcionam. Duas contas de teste, com dados distintos, só conseguem consultar seus próprios dados no painel, nas transações e nos orçamentos.
- Verificar que o frontend exibe um erro quando a API está indisponível, que o Compose não publica portas da API nem do banco e que recriar os contêineres de frontend e backend preserva os lançamentos.
- Executar lint, build e auditoria de dependências de produção para os dois serviços. Validar a configuração do Compose e o fluxo HTTPS em ambiente de teste.
