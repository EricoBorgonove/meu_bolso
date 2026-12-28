# Meu Bolso

Aplicativo de controle financeiro pessoal em português. O frontend Next.js exibe o painel, os lançamentos e os orçamentos. A API Node.js com Express autentica as contas e grava e consulta os dados no PostgreSQL.

Na tela **Contas**, você cadastra onde o dinheiro fica: conta corrente, poupança, carteira, investimentos ou outra. Cada conta tem um saldo inicial, que pode ser negativo, e um saldo atual calculado a partir dos lançamentos. Toda conta nova começa com a conta **Carteira**. Uma conta só pode ser excluída quando não tem lançamentos nem transferências. Com duas contas ou mais, o botão **Transferir** move dinheiro de uma conta para outra, com valor, data e descrição opcional: o valor sai do saldo da origem e entra no do destino. A transferência não é receita nem despesa. Ao criar ou editar uma conta, a opção **Somar no saldo total** pode ser desmarcada: a conta continua com saldo próprio e aparece marcada como **fora do total**, mas o saldo dela não soma no saldo total de **Contas** e do **Painel**. Assim, uma transferência entre duas contas que somam não muda o total; para uma conta fora do total, o valor sai do total; e de uma conta fora do total para outra que soma, o valor entra no total. A lista **Transferências recentes** mostra as últimas, com editar e excluir; excluir devolve os saldos das duas contas ao que eram.

Na tela **Transações**, o botão **Novo lançamento** registra receitas e despesas com tipo, valor, data, conta, categoria e descrição. Toda receita entra em uma conta, e toda despesa sai de uma conta ou de um cartão de crédito. O mesmo botão aparece no **Painel**. Cada lançamento pode ser editado ou excluído, e a exclusão pede confirmação. A tela filtra por mês e por conta ou cartão e mostra as receitas, as despesas e o saldo do mês, além dos pagamentos de fatura e das transferências entre contas do mês. Com o filtro de uma conta, a transferência aparece com **+** quando entra nela e **−** quando sai. O **Painel** mostra o saldo de cada conta, e o saldo total soma o saldo atual das contas que entram no total (saldo inicial, lançamentos, transferências, faturas e dívidas pagas, aportes e resgates de investimento). No topo do **Painel**, os seletores de **mês** e **ano** (e as setas) escolhem o período: receitas, despesas e resultado do mês, o gráfico dos seis meses até ele, as despesas por categoria e os orçamentos passam a ser os desse mês, e **Voltar ao mês atual** desfaz a escolha. O saldo das contas, as faturas atuais e os investimentos continuam mostrando a situação de hoje. A API recebe o mês em `GET /v1/dashboard?month=AAAA-MM` e responde também `currentMonthKey`, o mês de hoje. Na tela **Categorias**, você cria, renomeia, recolore e exclui categorias de receita e de despesa. Uma categoria com lançamentos não pode mudar de tipo. Ao excluir uma categoria, os lançamentos dela ficam sem categoria e os orçamentos dela são removidos. Cada usuário novo recebe categorias padrão: Salário e Outras receitas para receitas; Alimentação, Transporte, Moradia, Lazer, Saúde, Educação e Outras despesas para despesas. A migração `002` cria essas categorias também para os usuários já existentes. A migração `003` cria a conta Carteira para cada usuário existente e associa a ela todos os lançamentos anteriores. A migração `004` libera a gravação de orçamentos. A migração `005` cria os cartões e os pagamentos de fatura; os lançamentos existentes continuam nas contas. A migração `006` acrescenta os campos de parcelamento. A migração `007` cria as recorrências. A migração `008` acrescenta o Pix aos lançamentos e às recorrências. A migração `009` cria o registro de tentativas de login. A migração `010` acrescenta o nome de quem usa o app. A migração `011` cria as sessões; depois dela, todos precisam entrar de novo uma vez. A migração `012` permite trocar a senha. A migração `013` permite excluir a conta. A migração `014` torna o cadastro completo: ela **apaga todos os usuários existentes e os dados deles** e passa a exigir CPF, nascimento, celular, cidade, UF e aceite da política de privacidade. A migração `015` acrescenta o login com Google. A migração `016` cria os investimentos. A migração `017` cria a verificação de e-mail e os links de recuperação de senha; as contas que já usam o Google ficam com o e-mail confirmado, e as demais recebem o aviso para confirmar. A migração `018` permite trocar o e-mail e cadastrar um e-mail secundário. A migração `019` cria o painel de administração, o bloqueio de contas e o último acesso de cada conta. A migração `020` cria as transferências entre contas. A migração `021` acrescenta a opção de deixar contas fora do saldo total; as contas existentes continuam somando. A migração `022` cria as dívidas e os pagamentos de dívida. O botão com ícone de olho, no menu, oculta os valores em reais em todas as telas e nos gráficos. A escolha fica guardada no navegador, em um cookie, até ser desfeita. Ele serve para esconder os valores de quem está olhando a tela. Não é um bloqueio por senha: quem estiver com a sessão aberta pode mostrar os valores de novo.

Na tela **Dívidas**, você cadastra empréstimos, financiamentos e acordos com nome, credor opcional, valor total e data de início. Dívidas não entram no saldo total. Cada dívida mostra quanto já foi pago, quanto falta e uma barra de progresso, e o topo soma o **Total a pagar**. O botão **Pagar** registra um pagamento com valor, data e a conta de onde o dinheiro saiu, ou **Nenhuma (pago por fora)**. Com conta, o pagamento sai do saldo dela; em nenhum caso conta como despesa. Um pagamento não pode passar do que falta: se a dívida crescer com juros, edite o valor total, que não pode ficar abaixo do já pago. Quando o que falta chega a zero, a dívida aparece como **Quitada**. Excluir um pagamento devolve o valor à dívida e à conta. Uma dívida só pode ser excluída sem pagamentos, e uma conta com pagamentos de dívida não pode ser excluída. Em **Transações**, a seção **Pagamentos de dívida** mostra os do mês.

Na tela **Cartões**, você cadastra cartões de crédito com limite, dia de fechamento e dia de vencimento. No **Novo lançamento**, uma despesa pode ser paga com uma conta ou com um cartão. A compra no cartão entra na fatura certa: compras até o dia do fechamento caem na fatura que vence logo depois; as seguintes, na próxima. A fatura é identificada pelo mês do vencimento e guardada na compra, então mudar os dias do cartão só vale para compras novas. Cada cartão tem uma tela de fatura, com navegação entre meses, datas de fechamento e vencimento, situação (aberta, fechada, paga ou vencida), compras, limite disponível e o botão **Pagar fatura**. A compra no cartão conta como despesa no mês em que foi feita, mas só sai do saldo da conta quando a fatura é paga. O pagamento debita a conta escolhida e não conta de novo como despesa. Um cartão só pode ser excluído quando não tem compras nem pagamentos.

Uma despesa nova pode ser **parcelada** em até 72 vezes, no cartão ou numa conta. O valor informado é o total: ele é dividido em centavos, com a sobra na primeira parcela, e cada parcela vira um lançamento um mês depois do anterior. No cartão, as parcelas caem em faturas seguidas a partir da fatura da compra, e o limite fica tomado pelo total até as faturas serem pagas. As listas mostram a parcela como "(2/10)". Editar uma parcela altera só ela; excluir uma parcela exclui a compra parcelada inteira.

Um lançamento novo também pode **repetir** toda semana, todo mês ou todo ano, com data final opcional. Na tela **Recorrentes**, você vê e edita essas regras. Cada data vira um lançamento comum quando chega: a API lança as datas pendentes antes de cada leitura, no fuso de `APP_TIME_ZONE`, sem precisar de um processo agendado. No dia 31, num mês mais curto, o lançamento cai no último dia. Editar uma recorrência vale para as próximas datas; encerrar uma recorrência mantém os lançamentos já feitos. Um lançamento gerado e depois excluído não volta. A tela mostra quanto as recorrências somam num mês médio.

Um lançamento numa conta pode ser marcado como **Pix**. Em **Recorrentes**, o botão **Novo Pix recorrente** registra um Pix fixo, enviado ou recebido, com favorecido e chave Pix opcional. A chave é validada e guardada sem formatação: CPF (11 dígitos), CNPJ (14 dígitos), e-mail, celular com `+55` ou chave aleatória. Cada data vira um lançamento "Pix para Fulano" (ou "Pix de Fulano", na receita) na conta escolhida, e a lista tem um botão para copiar a chave. O app só registra: a transferência continua sendo feita no banco. Pix não pode sair de um cartão.

Na tela **Investimentos**, você cria contas de investimento, uma para cada corretora ou banco, e cadastra os ativos de cada uma. Ações, FIIs, ETFs, BDRs e cripto são acompanhados por quantidade e cotação, com preço médio pela média móvel (com as taxas). Renda fixa, fundos, previdência e outros são acompanhados pelo valor. Em cada ativo, **Movimentar** registra:
- compra ou aporte;
- venda ou resgate;
- proventos (dividendos, JCP, rendimentos de FII);
- nos ativos por valor, rendimentos e perdas.

**Cotação** atualiza o preço do ativo; ele também acompanha a negociação mais recente. **Atualizar valor** informa o saldo atual de um ativo por valor, e a diferença vira rendimento ou perda. O resultado de cada ativo é valor atual + resgates + proventos − aportes, ou seja, inclui o que já foi vendido e o que ainda está na carteira. A tela mostra os totais, o resultado em reais e em porcentagem sobre os aportes, e a distribuição por tipo de ativo. Aportes, resgates e proventos podem ser ligados a uma conta comum: o aporte sai do saldo dela e o resgate ou provento entra, sem contar como despesa ou receita. A cotação é informada à mão. Quem tem investimentos vê no **Painel** o valor investido, o resultado e o patrimônio, que é o saldo das contas mais o valor dos investimentos.

Na tela **Orçamentos**, você define um teto de gasto por categoria de despesa em cada mês, como "Alimentação até R$ 800". A tela mostra quanto já foi gasto, quanto resta e avisa quando o teto é ultrapassado. O gasto soma as despesas da categoria no mês, em contas e cartões. Num mês vazio, o botão **Copiar do mês anterior** repete os tetos do mês passado. O **Painel** mostra os orçamentos mais apertados, um alerta quando algum passa do teto e a fatura atual de cada cartão.

## Identidade visual

A logo é o bolso verde com uma nota de dinheiro, redesenhada em SVG no componente `src/components/brand/logo.tsx`. O nome "Meu Bolso" é texto, não imagem. O mesmo símbolo é o ícone da aba (`src/app/icon.svg`), com costuras mais grossas para ficar legível em tamanho pequeno. As cores da marca ficam em `src/app/globals.css` como escalas do Tailwind:
- `brand`: verde `#01570C` no tom 600 e verde-claro `#DAF9B9` no tom 100;
- `navy`: azul-marinho `#0A1424` no tom 950;
- `graphite`: `#2A2828`;
- o amarelo dourado `#F59E0B` é o `amber-500` do Tailwind. Ele só aparece em detalhes e fundos de alerta, porque como texto sobre o branco o contraste não é suficiente.

## App no celular (PWA)

O Meu Bolso pode ser instalado no celular e no computador como um app, sem loja. O botão **Instalar app**, no rodapé do menu, aparece enquanto o app não está instalado. No Chrome, no Edge e no Samsung Internet, ele abre a janela de instalação do navegador. Nos navegadores sem essa janela, ele mostra o passo a passo: no iPhone, **Compartilhar → Adicionar à Tela de Início**; no Android (Firefox e outros), **menu ⋮ → Instalar** ou **Adicionar à tela inicial**. No computador, o botão só aparece quando o navegador oferece a instalação. O manifesto (`src/app/manifest.ts`) define o nome, as cores e os ícones. O app abre em `/dashboard`, em tela cheia, com a barra do sistema em azul-marinho. Os ícones em `public/icons/` foram gerados a partir de `src/app/icon.svg`, com fundo branco; a versão `maskable` deixa margem para os recortes redondos do Android.

O service worker (`public/sw.js`) guarda só a página `public/offline.html`. Quando uma navegação falha por falta de rede, ele mostra "Sem conexão". Os dados financeiros nunca ficam em cache no aparelho: todas as telas são buscadas no servidor. O `sw.js` é servido sem cache, para cada deploy chegar a quem instalou o app. A CSP libera o service worker com `worker-src 'self'`, porque com `'strict-dynamic'` o `'self'` de `script-src` não vale para ele.

## Segurança

O site envia cabeçalhos de segurança em todas as respostas. A Content Security Policy usa um nonce novo a cada página (`src/proxy.ts`): só rodam os scripts que o próprio Next.js renderizou, e o site não pode ser aberto dentro de outro site. Por isso todas as páginas são renderizadas por requisição. Os demais cabeçalhos ficam em `next.config.ts`: HSTS (o navegador passa a usar só HTTPS), `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin` e uma `Permissions-Policy` que bloqueia câmera, microfone, localização e pagamentos.

Uma senha nova precisa ter de 10 caracteres a 72 bytes. A API recusa senhas comuns, senhas feitas só de números e símbolos, senhas com menos de 5 caracteres diferentes, uma palavra óbvia cercada de números e símbolos (como `Senha@2024`) e senhas que contêm o e-mail. Não há exigência de maiúscula ou símbolo; uma frase com algumas palavras é o mais recomendado. Na tela, um medidor mostra a força da senha enquanto ela é digitada. A regra vale para senhas novas; quem já tem conta continua entrando com a senha atual.

O cadastro pede nome completo, CPF, data de nascimento, celular, cidade e UF onde a pessoa mora, e-mail, senha e o aceite da [política de privacidade](src/app/privacidade/page.tsx), publicada em `/privacidade`. O CPF é validado pelos dígitos verificadores, guardado só com os 11 dígitos e único: cada CPF tem uma única conta. É preciso ter 18 anos ou mais. O celular é brasileiro, com DDD, e a UF vem da lista dos 27 estados. A data e a hora do aceite da política ficam gravadas. Na tela **Meu perfil**, aberta pelo nome no rodapé do menu, você altera nome, celular, cidade e UF. CPF, nascimento e e-mail identificam a conta e não mudam; o CPF aparece com o meio escondido.

Cada login abre uma sessão de 7 dias na tabela `sessions`, com o navegador e o IP de quem entrou. O cookie é um JWT assinado com o id da sessão, e a API confere a cada requisição se a sessão ainda existe. Por isso **Sair** encerra a sessão de verdade: o cookie deixa de valer mesmo que alguém tenha uma cópia. Em **Meu perfil**, a lista **Aparelhos conectados** mostra onde a conta está aberta e quando cada aparelho foi usado pela última vez, com botões para encerrar uma sessão ou sair de todos os outros aparelhos.

Em **Meu perfil**, a seção **Senha** troca a senha. Ela pede a senha atual, aplica as regras de senha nova e, depois da troca, encerra as sessões dos outros aparelhos. Errar a senha atual conta no mesmo limite de tentativas do login.

A seção **Excluir conta**, no fim de **Meu perfil**, apaga a conta e todos os dados dela: contas, cartões, pagamentos, lançamentos, recorrências, categorias, orçamentos, sessões e o registro de tentativas de login. Ela pede a senha atual e uma confirmação, e não pode ser desfeita. Os dados continuam nos backups feitos antes da exclusão até eles serem descartados.

### Verificação de e-mail e recuperação de senha

Quem cria a conta com e-mail e senha recebe um e-mail com o link de confirmação, válido por 24 horas. A pessoa já pode usar o app, mas as telas logadas mostram no topo o aviso **Confirme seu e-mail**, com o botão **Reenviar e-mail de verificação**. O link abre `/verificar-email`, que confirma o e-mail ou explica que o link venceu ou é inválido. Um link já usado numa conta confirmada responde como sucesso, porque alguns serviços de e-mail abrem os links antes da pessoa. Quem entra pelo Google já tem o e-mail confirmado pelo Google. A API informa `emailVerified` em `GET /v1/auth/me`, para exigir e-mail confirmado em ações sensíveis que vierem a existir, como trocar o e-mail ou exportar os dados.

Na tela de login, **Esqueci minha senha** abre `/esqueci-senha`. A resposta é sempre "Se o e-mail estiver cadastrado, enviamos um link", exista ou não a conta, e o e-mail sai em segundo plano, para o tempo de resposta não denunciar a conta. O link abre `/redefinir-senha`, que confere o link antes de mostrar o formulário. Ele vale por 30 minutos e uma única vez. A nova senha segue as regras de senha nova e é gravada com bcrypt, como no cadastro. Redefinir a senha encerra **todas** as sessões da conta, confirma o e-mail (o link chegou nele) e zera os erros de senha anteriores. Uma conta criada pelo Google e sem senha recebe, em vez do link, um aviso de que entra com o Google e pode criar uma senha em **Meu perfil**.

Em **Meu perfil**, a seção **E-mail** troca o e-mail principal. Ela pede o novo endereço e a senha atual (contas só com Google não têm senha para pedir) e envia o link de confirmação ao novo endereço, válido por 1 hora. O e-mail só muda quando o link é aberto; até lá, a tela mostra a troca pendente, com a opção de cancelar. Depois da troca, o novo e-mail fica confirmado, o login passa a ser por ele, o endereço antigo recebe um aviso e os links de redefinição pendentes deixam de valer. O login com Google continua ligado pela conta Google, não pelo e-mail. Um e-mail que já é de outra conta é recusado.

A mesma seção cadastra um **e-mail secundário**, opcional, que serve só para recuperar a senha: depois de confirmado pelo link (válido por 24 horas), **Esqueci minha senha** aceita também esse endereço e envia o link para ele. Ele não serve para entrar. Redefinir a senha por um link enviado ao secundário não confirma o e-mail principal. O secundário deve ser diferente do principal e de e-mails de outras contas, e só um secundário confirmado é único: outra conta pode deixá-lo pendente, mas não confirmá-lo. Ele pode ser trocado ou removido a qualquer momento. Trocar o e-mail ou o secundário conta no limite de envios.

Os links levam um token de 32 bytes aleatórios em base64url. A tabela `auth_tokens` guarda só o hash SHA-256 dele, com o tipo, a validade e a data de uso. Um link novo invalida os anteriores do mesmo tipo. Cada e-mail pode pedir 5 envios por hora (verificação ou recuperação), contando também os e-mails não cadastrados; cada IP, 20 envios por hora. Cada IP pode usar 10 links a cada 15 minutos, válidos ou não. Os links são montados com `APP_URL`, nunca com o endereço da requisição, e os e-mails não têm imagens nem recursos externos.

O envio usa SMTP com nodemailer (`backend/src/mailer.ts`), configurado na API por `SMTP_HOST`, `SMTP_PORT` (padrão `465`), `SMTP_SECURE` (padrão `true`, TLS implícito), `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` e `APP_URL`. Com `SMTP_HOST` definido, `APP_URL` é obrigatório. `SMTP_TLS_REJECT_UNAUTHORIZED=false` aceita um certificado autoassinado no servidor de e-mail; use só enquanto ele não tiver um certificado válido. Sem `SMTP_HOST`, nenhum e-mail sai: o log da API registra o envio e, fora de produção, mostra o link, para testar localmente. Em produção, o log nunca mostra endereço, token nem link.

### Login com Google

Com o Google configurado, as telas de entrar e de criar conta mostram **Continuar com Google**. O fluxo usa OAuth 2.0 com OpenID Connect, PKCE (S256), `state` e `nonce`, e pede só os escopos `openid email profile`. O frontend guarda `state`, `nonce` e o verificador PKCE num cookie de 10 minutos e confere o `state` na volta. A API troca o código pelo ID token no Google, confere a assinatura pelas chaves públicas do Google, o emissor, o público, o `nonce` e se o e-mail foi verificado. A conta fica ligada pelo identificador fixo da conta Google (`google_sub`), que não muda se a pessoa trocar o e-mail no Google.

- **Primeira entrada:** o Google não informa CPF, nascimento, celular nem cidade. A pessoa cai em **Complete seu cadastro**, com nome e e-mail do Google, e a conta nasce sem senha. Valem as mesmas regras do cadastro, inclusive um CPF por conta.
- **E-mail de uma conta com senha:** a tela **Ligar ao Google** pede a senha dessa conta uma vez; depois, o Google entra direto. Errar a senha conta no limite de tentativas do login.
- **E-mail de uma conta ligada a outra conta Google:** o login é recusado.
- **Conta sem senha:** em **Meu perfil**, a seção **Senha** vira **Definir senha**, sem pedir senha atual. **Excluir conta** pede que se digite `EXCLUIR`. O Google só pode ser desconectado depois de definida uma senha, para a pessoa não ficar sem como entrar.

Entre o retorno do Google e o passo seguinte, a API entrega uma ficha assinada com `SESSION_SECRET`, válida por 15 minutos, que o frontend guarda num cookie `httpOnly`.

Para ligar o login com Google:

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto e configure a **tela de consentimento OAuth** (tipo externo), com o nome do app, um e-mail de suporte e o link `https://SEU_DOMINIO/privacidade` como política de privacidade.
2. Em **Credenciais**, crie um **ID do cliente OAuth** do tipo **Aplicativo da Web**, com o URI de redirecionamento autorizado `https://SEU_DOMINIO/auth/callback`.
3. Defina na API `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `GOOGLE_REDIRECT_URI` (o mesmo URI do passo 2). Sem as três, o botão não aparece e o resto funciona igual.
4. Publique o app na tela de consentimento (de **Teste** para **Em produção**). Em teste, só entram os e-mails cadastrados como testadores. Os escopos básicos não exigem revisão do Google.

Para validar o login e enviar e-mails, a API precisa acessar a internet. Por isso, nos arquivos Compose, o serviço `api` também está na rede `egress`, que tem saída para a internet; nenhuma porta da API é publicada.

A API limita as tentativas de entrar e de criar conta, e quem passa do limite recebe `429` com o tempo de espera em `Retry-After`. Depois de 8 senhas erradas no mesmo e-mail em 15 minutos, esse e-mail fica bloqueado até a tentativa mais antiga sair da janela, mesmo vindo de outro IP; um login certo zera a contagem. Um IP com 30 senhas erradas em 15 minutos, em qualquer e-mail, também é bloqueado. Cada IP pode fazer 5 cadastros por hora, contando os de e-mail repetido. As tentativas ficam na tabela `auth_attempts` (migração `009`) com o e-mail, o IP e o resultado, e são apagadas depois de um dia. O frontend repassa o IP do visitante à API em `x-client-ip`, lido de `X-Real-IP` ou do último item de `X-Forwarded-For`; por isso o site deve ficar atrás do proxy reverso, que define esses cabeçalhos.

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

O serviço `migrate` deve encerrar com código 0. A API usa um papel de banco limitado. Ele cria e consulta usuários e grava contas, cartões, pagamentos de fatura, transferências, dívidas, lançamentos, categorias e orçamentos. Só o processo de migração tem permissão de alterar o esquema.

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

## Painel de administração

Um único administrador acessa `/admin`. Ele entra pela mesma tela de login, com e-mail e senha, e em seguida digita o código de 6 dígitos de um aplicativo autenticador (Google Authenticator, Authy, Microsoft Authenticator). Ele não tem acesso às telas de usuário, e a sessão de usuário não abre o painel: as duas são conferidas pela API, com cookies e tabelas separados.

O painel mostra, sem nenhum dado financeiro:

- **Visão geral:** total de contas, contas ativas (acesso em 24 horas, 7 e 30 dias), novas em 30 dias, e-mails confirmados, contas com Google e com e-mail secundário, bloqueadas, sessões abertas, senhas erradas em 24 horas, cadastros por mês e contas por estado.
- **Contas:** busca por nome ou e-mail e filtro por situação (ativas, sem uso há 30 dias, e-mail não confirmado, bloqueadas). Cada conta mostra cadastro (CPF com o meio escondido), criação, último acesso, aparelhos conectados e **quantidades** de contas, cartões, lançamentos, recorrências e contas de investimento.
- **Ações numa conta:** bloquear (com motivo; a pessoa sai de todos os aparelhos e não consegue entrar), desbloquear, encerrar as sessões e reenviar a confirmação de e-mail.
- **Registro:** entradas no painel, senhas e códigos errados, contas abertas e cada ação, com data e IP. A API só consegue incluir e ler esse registro, nunca alterar ou apagar.

Segurança do administrador:

- As credenciais ficam só no ambiente da API: `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` (hash bcrypt em base64url) e `ADMIN_TOTP_SECRET` (segredo do autenticador, em base32). Nenhuma tabela guarda administradores, e nada no banco permite criar outro. Sem os três valores, não há administrador; com só parte deles, a API não sobe.
- O e-mail do administrador não pode ser usado em cadastro, login com Google, troca de e-mail nem e-mail secundário.
- O código do autenticador vale uma única vez. A sessão dura até 8 horas e cai depois de 30 minutos parada. O cookie é `SameSite=Strict`.
- Cinco senhas ou códigos errados a partir do mesmo IP em 15 minutos bloqueiam o login do administrador desse IP; vinte erros de qualquer IP bloqueiam o login para todos por 15 minutos.

### Entrada pelo painel de outro site

Com `ADMIN_SITE_URL` (por exemplo, `https://www.exemplo.com`), o administrador também entra pelo painel desse site, sem login aqui. O site pede a senha e o código e abre `/admin/acesso#bilhete`. A API pergunta a ele se o bilhete vale (`POST /api/admin/ticket`, com `system: "meubolso"`); o bilhete dura 60 segundos e serve uma vez. A sessão tem os mesmos limites, a entrada fica no **Registro** e **Sair** volta ao painel do site.

Quem controla esse site entra no painel: use só um site seu. A variável funciona com ou sem as três `ADMIN_*` acima, e deixá-la vazia desliga essa entrada e encerra as sessões abertas por ela.

### Criar ou trocar o administrador com senha própria


1. No Dokploy, abra o terminal do contêiner `api` (ou, no seu computador, rode `npm run build` em `backend/`).
2. Execute `cd /app && node dist/admin-setup.js admin@seu-dominio.com` (no seu computador, só `node dist/admin-setup.js ...` dentro de `backend/`). O script pede a senha sem mostrá-la, com no mínimo 14 caracteres e as mesmas regras das senhas de usuário (inclusive não conter o e-mail).
3. No aplicativo autenticador, adicione uma conta com a chave que o script mostra e digite o código que aparecer, para o script conferir.
4. Copie as três linhas `ADMIN_*` impressas para a aba **Environment** e faça o deploy. Nada fica gravado em disco.

Para trocar a senha ou o celular do autenticador, rode o script de novo e substitua os três valores.

## Deploy no Dokploy

1. Crie um serviço do tipo **Compose** a partir do repositório, na branch `main`. Defina `compose.dokploy.yaml` como **Compose Path**.
2. Na aba **Environment**, defina `POSTGRES_PASSWORD`, `DB_MIGRATOR_PASSWORD`, `DB_APP_PASSWORD` e `SESSION_SECRET` com valores distintos, gerados com `openssl rand -hex 32`. Defina também `APP_TIME_ZONE=America/Manaus` ou o fuso desejado. Para o login com Google, defina `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `GOOGLE_REDIRECT_URI` (veja [Login com Google](#login-com-google)). Para os e-mails, defina `APP_URL` (o endereço público do site), `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` e `MAIL_FROM` (veja [Verificação de e-mail e recuperação de senha](#verificação-de-e-mail-e-recuperação-de-senha)). Para o painel de administração, defina `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` e `ADMIN_TOTP_SECRET` (veja [Painel de administração](#painel-de-administração)). Guarde os valores entre atualizações.
3. Na aba **Domains**, direcione o domínio com HTTPS ao serviço `web`, porta interna `3000`, e faça o deploy. Essa porta fica dentro do contêiner e o Traefik a acessa pela rede do Dokploy. [Configuração de domínios no Dokploy](https://docs.dokploy.com/docs/core/docker-compose/domains)

O serviço `backup` faz o backup diário sozinho (veja [Backup e restauração](#backup-e-restauração)). Para fazer um backup avulso por SSH, identifique o contêiner `db` desse projeto no Dokploy e substitua `NOME_DO_CONTAINER_DB` pelo nome ou ID dele. Guarde o dump em local protegido, com uma cópia fora da VPS.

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

O dump inclui os dados financeiros, os dados pessoais (como CPF) e hashes de senha: guarde-o protegido.

### Backup diário automático

O serviço `backup` do compose roda `pg_dump` todo dia à **00:00** no fuso de `APP_TIME_ZONE` e grava `meu-bolso-AAAA-MM-DD_HHMM.dump` (formato `-Fc`, só o dono lê) no volume `backups`. Ele mantém os últimos 14 dias e apaga os mais antigos. O dump é gravado primeiro como `.partial` e só ganha o nome final quando termina, então um backup interrompido nunca parece completo. Uma falha aparece no log do serviço e é tentada de novo a cada minuto enquanto durar a hora do backup. Variáveis opcionais: `BACKUP_HOUR` (0 a 23, padrão `0`), `BACKUP_KEEP_DAYS` (padrão `14`) e `BACKUP_TIME_ZONE` (padrão `APP_TIME_ZONE`). O script fica em `deploy/backup/backup.sh`.

Para conferir os backups e fazer um na hora, abra o terminal do serviço `backup` no Dokploy ou use:

```sh
docker compose logs backup
docker compose exec backup ls -lh /backups
docker compose exec backup bash /usr/local/bin/backup.sh now
```

O volume `backups` fica na mesma VPS que o banco: ele protege contra erros e dados corrompidos, mas não contra a perda da VPS. Copie os arquivos para fora dela com regularidade, por exemplo com `docker compose cp backup:/backups ./backups-copia` ou com o backup de volumes do Dokploy enviando o volume `backups` para um armazenamento S3.

### Backup avulso

```sh
umask 077
docker compose exec -T db pg_dump -U postgres -d meu_bolso -Fc > "meu-bolso-$(date +%F).dump"
```

### Restauração

Para restaurar a partir do volume, copie o arquivo para o host com `docker compose cp backup:/backups/meu-bolso-AAAA-MM-DD_HHMM.dump .`. Para testar restauração, use um nome de projeto separado e um volume novo. Restaure antes de subir os outros serviços, de modo que as tabelas de destino estejam vazias e os papéis já tenham sido criados. Escolha uma porta livre para o frontend de teste.

```sh
docker compose -p meu-bolso-restore up -d --wait db
docker compose -p meu-bolso-restore exec -T db pg_restore --exit-on-error --single-transaction -U postgres -d meu_bolso < meu-bolso-AAAA-MM-DD.dump
WEB_PORT=3001 docker compose -p meu-bolso-restore up -d --build
```

## Desenvolvimento e validação

O frontend está na raiz e o backend em `backend/`. Execute `npm ci`, `npm run lint` e `npm run build` em cada pasta. Para executar o frontend localmente, copie `.env.local.example` para `.env.local` e use `npm run dev`.

O backend pode rodar fora do Docker. Use `DATABASE_URL` ou as variáveis padrão do PostgreSQL (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`). Aplique `npm run db:migrate` com o papel de migração. Inicie com `npm start`, o papel da aplicação e um `SESSION_SECRET` de pelo menos 32 bytes. A API escuta em `127.0.0.1:4000` por padrão.

O teste de integração requer instâncias **descartáveis** da API e do PostgreSQL. Use a URL da API em `TEST_API_URL` e a conexão de migração do banco de teste em `TEST_DATABASE_URL`. Em `backend/`, execute `npm test`. Os testes registram usuários e criam, editam e excluem contas, transferências, dívidas, cartões, pagamentos de fatura, categorias, orçamentos, recorrências e lançamentos. Eles verificam a validação, a fatura de cada compra, os saldos, os orçamentos e o isolamento entre usuários e removem os usuários de teste no final. O teste do login com Google sobe um Google falso na porta `TEST_GOOGLE_PORT` (padrão `54010`). Para ele rodar, inicie a API de teste com `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `GOOGLE_REDIRECT_URI` quaisquer, `GOOGLE_TOKEN_URL=http://127.0.0.1:54010/token` e `GOOGLE_JWKS_URL=http://127.0.0.1:54010/jwks`, e passe ao teste os mesmos valores em `TEST_GOOGLE_CLIENT_ID` e `TEST_GOOGLE_CLIENT_SECRET`. Sem o Google configurado na API, esse teste é pulado. O teste de e-mail sobe um servidor SMTP falso na porta `TEST_SMTP_PORT` e lê os links dos e-mails recebidos. Para ele rodar, inicie a API de teste com `SMTP_HOST=127.0.0.1`, `SMTP_PORT` igual a `TEST_SMTP_PORT`, `SMTP_SECURE=false` e `APP_URL=http://127.0.0.1:53000`. Sem `TEST_SMTP_PORT`, esse teste é pulado. O teste do painel de administração precisa da API de teste com `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` e `ADMIN_TOTP_SECRET`, e dos mesmos dados em `TEST_ADMIN_EMAIL`, `TEST_ADMIN_PASSWORD` (a senha em texto) e `TEST_ADMIN_TOTP_SECRET`; sem eles, é pulado. O teste da entrada pelo painel do site sobe um site falso na porta `TEST_ADMIN_SITE_PORT`; para ele rodar, inicie a API de teste com `ADMIN_SITE_URL=http://127.0.0.1:` e a mesma porta.

### Rotas da API

As rotas de autenticação e de perfil:

| Método e rota | Descrição |
| --- | --- |
| `POST /v1/auth/register` | Cria a conta com `name` (até 80 caracteres), `cpf`, `birthDate` (`AAAA-MM-DD`), `phone`, `city`, `state` (UF), `acceptTerms: true`, `email` e `password`, abre a sessão e responde `201`. E-mail ou CPF já cadastrado responde `409`. |
| `POST /v1/auth/login` | Abre a sessão com `email` e `password`. Senha errada responde `401`; excesso de tentativas, `429`; conta bloqueada, `403`. |
| `POST /v1/auth/logout` | Encerra a sessão atual no banco, apaga o cookie e responde `204`. |
| `GET /v1/auth/google` | Responde `{ "enabled": true }` se o login com Google estiver configurado. |
| `POST /v1/auth/google/start` | Gera `state`, `nonce` e o verificador PKCE e responde com eles e a `url` de autorização do Google. |
| `POST /v1/auth/google/callback` | Recebe `code`, `codeVerifier` e `nonce`. Conta ligada: abre a sessão. Senão responde `status` (`register` ou `link`), `ticket`, `email` e `name`. E-mail de conta ligada a outro Google responde `409`. |
| `POST /v1/auth/google/register` | Cria a conta com `ticket` e os dados do cadastro (sem `email` e `password`), abre a sessão e responde `201`. Ficha vencida ou inválida responde `401`. |
| `POST /v1/auth/google/link` | Liga o Google à conta do e-mail da `ticket`, conferindo `password`, e abre a sessão. |
| `DELETE /v1/auth/google` | Desliga o Google da conta da sessão e responde `204`. Sem senha definida, responde `400`. |
| `POST /v1/auth/email/verify` | Abre um link de confirmação com o `token`: do e-mail da conta, de troca de e-mail ou do e-mail secundário. Responde `kind` (`verify_email`, `change_email` ou `verify_secondary`) e `status` (`verified`, `changed` ou `secondary`, com o `email` nos dois últimos), ou `already` se o link já foi usado e o efeito está valendo. Link inválido ou usado responde `400`; vencido, `410`; e-mail que passou a ser de outra conta, `409`. |
| `POST /v1/auth/email/change` | Com `email` e `password` (senha atual), envia o link de confirmação ao novo e-mail e responde `204`. E-mail de outra conta responde `409`. |
| `DELETE /v1/auth/email/change` | Cancela a troca pendente e responde `204`. |
| `POST /v1/auth/email/secondary` | Com `email` e `password`, define o e-mail secundário (pendente), envia o link de confirmação e responde `204`. |
| `DELETE /v1/auth/email/secondary` | Remove o e-mail secundário e responde `204`. |
| `POST /v1/auth/email/resend` | Reenvia o link de confirmação para a conta da sessão e responde `204`. E-mail já confirmado responde `400`. |
| `POST /v1/auth/password/forgot` | Com `email` (principal ou secundário confirmado), envia o link de redefinição (ou o aviso de conta Google) e responde sempre a mesma `message`, exista ou não a conta. |
| `POST /v1/auth/password/reset/check` | Confere o `token` de redefinição sem usá-lo e responde o `email` da conta. |
| `POST /v1/auth/password/reset` | Define `password` com o `token`, encerra todas as sessões da conta e responde `204`. |
| `POST /v1/admin/login/totp` | Segunda etapa do login do administrador: com a `ticket` que `POST /v1/auth/login` devolve (`{ "admin": true, "ticket": ... }`) e o `code` do autenticador, abre a sessão do painel. |
| `POST /v1/admin/login/site` | Entrada pelo painel do site de `ADMIN_SITE_URL`: confere nele a `ticket` e abre a sessão. Bilhete recusado responde `401`; site fora do ar, `424`; sem a variável, `404`. |
| `POST /v1/admin/logout` | Encerra a sessão do administrador e responde `204` ou, para quem entrou pelo painel do site, `200` com `returnTo`. |
| `GET /v1/admin/overview` | Números gerais, `signups` (12 meses) e `states`. Só para o administrador, como as rotas abaixo. |
| `GET /v1/admin/users` | Contas, 25 por página, com `q` (nome ou e-mail), `status` (`all`, `active`, `inactive`, `unverified`, `blocked`) e `page`. |
| `GET /v1/admin/users/:id` | Uma conta, com `sessionList`, `history` e `failedLogins24h`. Fica no registro. |
| `POST /v1/admin/users/:id/block` | Bloqueia com `reason` e encerra as sessões. `POST /v1/admin/users/:id/unblock` desbloqueia. |
| `DELETE /v1/admin/users/:id/sessions` | Encerra todas as sessões da conta. |
| `POST /v1/admin/users/:id/resend-verification` | Reenvia o link de confirmação de e-mail. |
| `GET /v1/admin/audit` | Registro, 50 por vez, do mais novo para o mais antigo; `before` continua de onde `next` parou. |
| `GET /v1/auth/session` | Responde `userId` e `email` da sessão. |
| `GET /v1/auth/me` | Dados da conta: `userId`, `email`, `name`, `cpf` (11 dígitos), `birthDate`, `phone` (11 dígitos), `city`, `state`, `termsAcceptedAt`, `createdAt`, `hasPassword`, `googleLinked`, `emailVerified`, `secondaryEmail`, `secondaryEmailVerified` e `pendingEmail` (novo e-mail aguardando confirmação). |
| `PATCH /v1/auth/me` | Altera os campos enviados entre `name`, `phone`, `city` e `state`. |
| `DELETE /v1/auth/me` | Exclui a conta e todos os dados com `password` (senha atual) ou, numa conta sem senha, `confirm: "EXCLUIR"`; apaga o cookie e responde `204`. Senha errada responde `400`. |
| `POST /v1/auth/password` | Troca a senha com `currentPassword` e `newPassword` (numa conta sem senha, só `newPassword` define a primeira), encerra as outras sessões e responde `204`. Senha atual errada responde `400`. |
| `GET /v1/auth/sessions` | Sessões abertas, a atual primeiro, com `current`, `userAgent`, `ip`, `createdAt`, `lastSeenAt` e `idleMinutes`. |
| `DELETE /v1/auth/sessions/:id` | Encerra uma sessão e responde `204`. |
| `DELETE /v1/auth/sessions?scope=others` | Encerra todas as sessões menos a atual e responde `204`. |

Todas as rotas abaixo exigem o cookie de sessão. Elas só leem e alteram dados do usuário da sessão. Erros respondem com `{ "error": "mensagem" }`.

| Método e rota | Descrição |
| --- | --- |
| `GET /v1/categories` | Lista as categorias do usuário, com `transactionCount`. |
| `POST /v1/categories` | Cria uma categoria e responde `201`. |
| `PATCH /v1/categories/:id` | Altera os campos enviados. Mudar o tipo de uma categoria com lançamentos ou orçamentos responde `409`. |
| `DELETE /v1/categories/:id` | Exclui a categoria e responde `204`. Os lançamentos dela ficam sem categoria. |
| `GET /v1/accounts` | Lista as contas com `initialBalance`, `balance` (saldo atual), `includeInTotal` e `transactionCount`. |
| `POST /v1/accounts` | Cria uma conta com `name`, `type`, `initialBalance` e `includeInTotal` (padrão `true`) e responde `201`. |
| `PATCH /v1/accounts/:id` | Altera os campos enviados. |
| `DELETE /v1/accounts/:id` | Exclui a conta e responde `204`. Com lançamentos, pagamentos de fatura ou de dívida, ou transferências, responde `409`. |
| `GET /v1/transfers?account=ID` | Lista as 20 transferências mais recentes, com `fromAccountId`, `fromAccountName`, `toAccountId`, `toAccountName`, `amount`, `date` e `description`. `account` restringe às que saem dessa conta ou entram nela. |
| `POST /v1/transfers` | Cria uma transferência com `fromAccountId`, `toAccountId` (contas diferentes, as duas do usuário), `amount`, `date` e `description` opcional, e responde `201`. |
| `PATCH /v1/transfers/:id` | Substitui todos os campos da transferência. |
| `DELETE /v1/transfers/:id` | Exclui a transferência e responde `204`. |
| `GET /v1/debts` | Lista as dívidas, as em aberto primeiro, com `amount`, `paid`, `remaining`, `paymentCount` e os pagamentos em `payments`. |
| `POST /v1/debts` | Cria uma dívida com `name`, `creditor` opcional, `amount` e `startDate`, e responde `201`. |
| `PATCH /v1/debts/:id` | Substitui todos os campos da dívida. `amount` não pode ficar abaixo do já pago. |
| `DELETE /v1/debts/:id` | Exclui a dívida e responde `204`. Com pagamentos, responde `409`. |
| `POST /v1/debts/:id/payments` | Registra um pagamento com `amount`, `date` e `accountId` opcional, sem passar do que falta, e responde `201`. |
| `DELETE /v1/debts/:id/payments/:paymentId` | Exclui o pagamento e responde `204`. |
| `GET /v1/cards` | Lista os cartões com `used` (compras não pagas), `available`, `currentInvoice` (fatura que recebe as compras de hoje), `currentInvoiceTotal` (em aberto nela) e `transactionCount`. |
| `POST /v1/cards` | Cria um cartão e responde `201`. |
| `PATCH /v1/cards/:id` | Altera os campos enviados. |
| `DELETE /v1/cards/:id` | Exclui o cartão e responde `204`. Com compras ou pagamentos, responde `409`. |
| `GET /v1/cards/:id/invoice?month=AAAA-MM` | Fatura que vence no mês (padrão: a atual), com `closingDate`, `dueDate`, `status` (`open`, `closed`, `paid` ou `overdue`), `total`, `paid`, `remaining`, `transactions` e `payments`. |
| `POST /v1/cards/:id/payments` | Paga a fatura com `accountId`, `invoiceMonth`, `amount` e `date`, e responde `201`. |
| `DELETE /v1/cards/:id/payments/:paymentId` | Exclui o pagamento e responde `204`. |
| `GET /v1/budgets?month=AAAA-MM` | Orçamentos do mês com `limit` e `spent`, e `previousMonthCount`. Sem `month`, usa o mês corrente. |
| `POST /v1/budgets` | Cria o orçamento de `categoryId` (despesa) em `month` com `limit` e responde `201`. Repetir a categoria no mês responde `409`. |
| `POST /v1/budgets/copy` | Copia para `month` os orçamentos do mês anterior que ainda não existem. |
| `PATCH /v1/budgets/:id` | Altera o `limit`. |
| `DELETE /v1/budgets/:id` | Exclui o orçamento e responde `204`. |
| `GET /v1/investments` | Resumo dos investimentos: `totals`, `accounts` (cada uma com `assetCount` e `totals`) e `allocation` (valor por tipo de ativo). |
| `POST /v1/investments` | Cria uma conta de investimento com `name` e `institution` (opcional) e responde `201` com o detalhe dela. |
| `GET /v1/investments/:id` | Detalhe da conta: `account`, `totals`, `assets` (com quantidade, cotação, preço médio, valor, aportes, resgates, proventos e resultado) e `movements`, da mais recente para a mais antiga. |
| `PATCH /v1/investments/:id` | Altera `name` ou `institution`. |
| `DELETE /v1/investments/:id` | Exclui a conta e responde `204`. Com ativos, responde `409`. |
| `POST /v1/investments/:id/assets` | Cria um ativo com `name`, `kind` e `price` (opcional) e responde `201`. |
| `PATCH /v1/investment-assets/:id` | Altera `name`, `kind` ou `price` (a cotação; a data passa a ser hoje). |
| `DELETE /v1/investment-assets/:id` | Exclui o ativo e as movimentações dele e responde `204`. |
| `POST /v1/investment-assets/:id/movements` | Registra uma movimentação e responde `201` com o detalhe da conta. |
| `POST /v1/investment-assets/:id/value` | Num ativo por valor, informa o `value` atual numa `date`; a diferença vira rendimento ou perda. |
| `DELETE /v1/investment-movements/:id` | Exclui a movimentação e responde com o detalhe da conta. Se o ativo ficasse negativo, responde `400`. |
| `GET /v1/recurrences` | Lista as recorrências com `nextDate` (próxima data a lançar, ou `null` se acabou) e `transactionCount`. |
| `POST /v1/recurrences` | Cria uma recorrência e lança as datas que já chegaram; responde `201`. |
| `PATCH /v1/recurrences/:id` | Altera `amount`, a origem, `categoryId`, `description` ou `endDate`, para as próximas datas. |
| `DELETE /v1/recurrences/:id` | Encerra a recorrência e responde `204`. Os lançamentos gerados continuam. |
| `GET /v1/transactions?month=AAAA-MM&account=ID&card=ID` | Lista os lançamentos do mês, com `income`, `expense` e `balance`, os pagamentos de fatura do mês em `payments` as transferências do mês em `transfers` e os pagamentos de dívida em `debtPayments`, que não entram nos totais. Sem `month`, usa o mês corrente em `APP_TIME_ZONE`. `account` ou `card` restringem a uma conta ou a um cartão. |
| `POST /v1/transactions` | Cria um lançamento e responde `201`. |
| `PATCH /v1/transactions/:id` | Altera os campos enviados. |
| `DELETE /v1/transactions/:id?scope=installments` | Exclui o lançamento e responde `204`. Com `scope=installments`, exclui todas as parcelas da compra. |

Uma conta tem `name` (até 60 caracteres, sem repetir entre as contas do usuário, senão `409`), `type` (`checking`, `savings`, `wallet`, `investment` ou `other`) e `initialBalance` (texto como `"-50.00"`, opcional, padrão `0`).

Um ativo tem `name` (até 60 caracteres, sem repetir na conta), `kind` e `price` (opcional, até 8 casas decimais). Os tipos `stock` (ação), `fii`, `etf`, `bdr` e `crypto` são acompanhados por quantidade e cotação; `fixed_income` (renda fixa), `fund`, `pension` (previdência) e `other`, pelo valor. Uma movimentação tem `type`, `date`, `note` (opcional, até 200 caracteres) e `cashAccountId` (opcional, só em `buy`, `sell` e `income`). Os tipos de movimentação são `buy` (aporte ou compra), `sell` (resgate ou venda), `income` (provento), `gain` (rendimento) e `loss` (perda). Em ativos com cotação, `buy` e `sell` levam `quantity` (até 8 casas), `unitPrice` e `fees` (opcional), e o total é calculado; `gain` e `loss` não existem, porque o ganho vem da cotação. Nos demais casos, informa-se `amount`. Uma venda maior que a posição responde `400`.

Uma recorrência tem os campos de um lançamento (`type`, `amount`, `accountId` ou `cardId`, `categoryId`, `description`), mais `frequency` (`weekly`, `monthly` ou `yearly`), `startDate` e `endDate` (opcional). Um Pix recorrente tem `method: "pix"`, `pixRecipient` (obrigatório, até 80 caracteres) e `pixKey` (opcional); a forma de pagamento não muda depois de criada.

Um cartão tem `name` (até 60 caracteres, sem repetir entre os cartões do usuário, senão `409`), `limit` (texto como `"2500.00"`, maior que zero), `closingDay` e `dueDay` (1 a 31; em meses mais curtos, vale o último dia).

Uma categoria tem `name` (até 40 caracteres, sem repetir no mesmo tipo, senão `409`), `type` (`income` ou `expense`) e `color` (`#rrggbb`, opcional).

Um lançamento tem `type` (`income` ou `expense`), `amount` (texto como `"1234.56"`, maior que zero, até duas casas), `date` (`AAAA-MM-DD`), `accountId` (conta do próprio usuário) ou `cardId` (cartão do próprio usuário, só para despesas), `categoryId` (categoria do próprio usuário, do mesmo tipo), `description` (opcional, até 200 caracteres) e `method` (`"pix"` ou vazio; Pix só com `accountId`). Na criação, `installments` (1 a 72, padrão 1, só para despesas) divide `amount` em parcelas mensais; a resposta é a primeira parcela, com `installmentGroup`, `installmentNumber` e `installmentCount`.

Dados inválidos respondem `400`. Um registro de outro usuário responde `404`.
