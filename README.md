# Meu Bolso

Aplicativo de controle financeiro pessoal em português. O frontend Next.js exibe o painel, os lançamentos e os orçamentos. A API Node.js com Express autentica as contas e grava e consulta os dados no PostgreSQL.

Na tela **Transações**, o botão **Novo lançamento** registra receitas e despesas com tipo, valor, data, categoria e descrição. O mesmo botão aparece no **Painel**. Cada lançamento pode ser editado ou excluído, e a exclusão pede confirmação. A tela filtra por mês e mostra as receitas, as despesas e o saldo do mês. Cada conta nova recebe categorias padrão: Salário e Outras receitas para receitas; Alimentação, Transporte, Moradia, Lazer, Saúde, Educação e Outras despesas para despesas. A migração `002` cria essas categorias também para as contas já existentes. O cadastro de orçamentos pela interface fica para uma próxima etapa.

## Instalação na VPS

Requer Docker Engine com o plugin Docker Compose e um proxy reverso HTTPS. A instalação inicial cria um banco vazio.

1. Copie `.env.compose.example` para `.env` e restrinja o acesso com `chmod 600 .env`.
2. Gere um valor diferente com `openssl rand -hex 32` para cada uma das quatro variáveis secretas. Preencha `POSTGRES_PASSWORD`, `DB_MIGRATOR_PASSWORD`, `DB_APP_PASSWORD` e `SESSION_SECRET`. Guarde os valores entre atualizações. O banco usa as senhas de inicialização na criação do volume. Para trocar senhas depois, atualize também os papéis no PostgreSQL. Trocar `SESSION_SECRET` encerra as sessões existentes.
3. Ajuste `WEB_PORT` se a porta 3000 estiver ocupada. `APP_TIME_ZONE` define o mês de referência dos relatórios e usa `America/Manaus` por padrão.
4. Execute os comandos abaixo na raiz do projeto.

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps -a
docker compose logs migrate
```

O serviço `migrate` deve encerrar com código 0. A API usa um papel de banco limitado. Ele cria e consulta contas, grava lançamentos e categorias e lê orçamentos. Só o processo de migração tem permissão de alterar o esquema.

O frontend atende em `127.0.0.1:3000` no host. A API e o PostgreSQL ficam nas redes internas. Aponte o proxy reverso para o frontend. Exemplo de configuração dentro de um servidor HTTPS Nginx existente:

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

Se o proxy estiver em Docker, conecte o serviço `web` à rede externa já usada pelo proxy por meio de um arquivo Compose adicional. Use `web:3000` ou um alias dedicado como destino, e mantenha o proxy fora das redes `services` e `data`. Acesse `https://SEU_DOMINIO/auth/register`; o cookie de sessão em produção exige HTTPS.

## Deploy no Dokploy

1. Crie um serviço do tipo **Compose** a partir do repositório, na branch `main`. Defina `compose.dokploy.yaml` como **Compose Path**.
2. Na aba **Environment**, defina `POSTGRES_PASSWORD`, `DB_MIGRATOR_PASSWORD`, `DB_APP_PASSWORD` e `SESSION_SECRET` com valores distintos, gerados com `openssl rand -hex 32`. Defina também `APP_TIME_ZONE=America/Manaus` ou o fuso desejado. Guarde os valores entre atualizações.
3. Na aba **Domains**, direcione o domínio com HTTPS ao serviço `web`, porta interna `3000`, e faça o deploy. Essa porta fica dentro do contêiner e o Traefik a acessa pela rede do Dokploy. [Configuração de domínios no Dokploy](https://docs.dokploy.com/docs/core/docker-compose/domains)

Para fazer backup por SSH, identifique o contêiner `db` desse projeto no Dokploy e substitua `NOME_DO_CONTAINER_DB` pelo nome ou ID dele. Guarde o dump em local protegido, com uma cópia fora da VPS.

```sh
umask 077
docker exec NOME_DO_CONTAINER_DB pg_dump -U postgres -d meu_bolso -Fc > "meu-bolso-$(date +%F).dump"
```

## Atualização

Faça um backup antes de atualizar. Após trazer os arquivos da versão nova, execute a migração explícita e só depois atualize os serviços:

```sh
docker compose build web api
docker compose run --rm migrate
docker compose up -d --no-build
docker compose ps -a
```

O migrador registra os arquivos SQL aplicados. Uma segunda execução mantém os dados existentes. O volume `postgres-data` preserva o banco entre recriações. No Dokploy, o serviço `migrate` roda antes da API a cada deploy e aplica as migrações novas.

## Backup e restauração

Faça backup no host e armazene uma cópia protegida fora da VPS. O dump inclui os dados financeiros e hashes de senha.

```sh
umask 077
docker compose exec -T db pg_dump -U postgres -d meu_bolso -Fc > "meu-bolso-$(date +%F).dump"
```

Para testar restauração, use um nome de projeto separado e um volume novo. Restaure antes de subir os outros serviços, de modo que as tabelas de destino estejam vazias e os papéis já tenham sido criados. Escolha uma porta livre para o frontend de teste.

```sh
docker compose -p meu-bolso-restore up -d --wait db
docker compose -p meu-bolso-restore exec -T db pg_restore --exit-on-error --single-transaction -U postgres -d meu_bolso < meu-bolso-AAAA-MM-DD.dump
WEB_PORT=3001 docker compose -p meu-bolso-restore up -d --build
```

## Desenvolvimento e validação

O frontend está na raiz e o backend em `backend/`. Execute `npm ci`, `npm run lint` e `npm run build` em cada pasta. Para executar o frontend localmente, copie `.env.local.example` para `.env.local` e use `npm run dev`.

O backend pode rodar fora do Docker. Use `DATABASE_URL` ou as variáveis padrão do PostgreSQL (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`). Aplique `npm run db:migrate` com o papel de migração. Inicie com `npm start`, o papel da aplicação e um `SESSION_SECRET` de pelo menos 32 bytes. A API escuta em `127.0.0.1:4000` por padrão.

O teste de integração requer instâncias **descartáveis** da API e do PostgreSQL. Use a URL da API em `TEST_API_URL` e a conexão de migração do banco de teste em `TEST_DATABASE_URL`. Em `backend/`, execute `npm test`. Os testes registram contas, criam, editam e excluem lançamentos, verificam a validação e o isolamento entre contas e removem as contas de teste no final.

### Rotas da API

Todas as rotas abaixo exigem o cookie de sessão. Elas só leem e alteram dados da conta da sessão. Erros respondem com `{ "error": "mensagem" }`.

| Método e rota | Descrição |
| --- | --- |
| `GET /v1/categories` | Lista as categorias da conta. |
| `GET /v1/transactions?month=AAAA-MM` | Lista os lançamentos do mês, com `income`, `expense` e `balance`. Sem `month`, usa o mês corrente em `APP_TIME_ZONE`. |
| `POST /v1/transactions` | Cria um lançamento e responde `201`. |
| `PATCH /v1/transactions/:id` | Altera os campos enviados. |
| `DELETE /v1/transactions/:id` | Exclui o lançamento e responde `204`. |

O corpo de `POST` e `PATCH` aceita `type` (`income` ou `expense`), `amount` (texto como `"1234.56"`, maior que zero, até duas casas), `date` (`AAAA-MM-DD`), `categoryId` (categoria da própria conta, do mesmo tipo) e `description` (opcional, até 200 caracteres). Dados inválidos respondem `400`. Um lançamento de outra conta responde `404`.
