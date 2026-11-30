# Meu Bolso na VPS com Docker e PostgreSQL

## Objetivo e escopo

Executar o Meu Bolso na VPS do proprietário com Docker Compose. A instalação começará com um banco vazio. O Supabase atual não tem contas nem lançamentos a preservar.

A primeira entrega será a infraestrutura reproduzível e a adaptação das funcionalidades existentes. A segunda entrega será o cadastro e a manutenção de transações, categorias e orçamentos pela interface. Cartões, faturas, recorrências e importação bancária ficam fora desta migração.

## Abordagens

- **Escolhida: Next.js e PostgreSQL.** O Next.js continua atendendo a interface e as ações de servidor num único serviço. A aplicação acessa o PostgreSQL diretamente. Isso exige substituir as consultas da API do Supabase e reduz o número de serviços na VPS.
- **Alternativa: Supabase auto-hospedado.** Preservaria a API de dados atual, mas exigiria operar serviços adicionais que o app não usa para autenticação.

## Aplicação e dados

- Usar um pool PostgreSQL exclusivo do servidor, configurado por `DATABASE_URL`. Usar parâmetros SQL para valores e manter os filtros de proprietário associados à sessão autenticada.
- Preservar cadastro, login, logout, sessão JWT, saldo e gráficos do painel, lista de transações e progresso dos orçamentos. Conservar a semântica de datas e valores monetários. Exibir falhas de consulta de modo distinto de saldo zero ou ausência de registros.
- Criar migrações SQL versionadas para contas, categorias, transações e orçamentos, sem depender de `auth.users`, extensões do Supabase ou comandos de truncamento. Garantir no banco que uma categoria referenciada pertence ao proprietário do lançamento ou orçamento.
- Usar papéis distintos no banco para migrações e para a aplicação. O papel da aplicação não precisa de privilégios administrativos. Aplicar migrações em uma etapa explícita da instalação e da atualização, antes de iniciar a versão nova da aplicação.
- Revisar os alertas das dependências de produção e atualizar o Next.js e demais pacotes afetados conforme a auditoria atual. Validar a proteção de rotas ao atualizar a convenção de middleware.

## Operação na VPS

- Criar uma imagem de produção com build em estágios e processo sem privilégios administrativos. O Compose deve ter serviços para aplicação e banco, verificação de saúde e volume nomeado para os dados do PostgreSQL.
- Manter o banco na rede interna do Docker. Por padrão, publicar a aplicação em uma porta configurável no endereço local da VPS para integração com um proxy reverso HTTPS. Se o proxy já rodar em Docker, documentar a conexão da aplicação à rede desse proxy. Domínio, porta efetiva e configuração de TLS ficam para a publicação.
- Documentar variáveis, instalação limpa, atualização, backup e restauração. Manter senhas e `SESSION_SECRET` fora do Git e da imagem. O segredo da sessão deve persistir entre atualizações.
- A entrega inicial é a preparação e validação do repositório. A publicação real depende do acesso à VPS e da configuração do proxy de entrada.

## Critérios de aceitação

- A instalação com banco descartável e vazio aplica as migrações. Repetir a etapa de migração preserva os registros já inseridos.
- Cadastro, entrada e saída funcionam. Duas contas de teste, com dados distintos, só conseguem consultar seus próprios dados no painel, nas transações e nos orçamentos.
- Os dados continuam disponíveis após recriar o contêiner da aplicação. A porta do PostgreSQL fica restrita à rede interna.
- Lint, build de produção, auditoria de dependências de produção e validação da configuração Compose são executados e seus resultados registrados.
