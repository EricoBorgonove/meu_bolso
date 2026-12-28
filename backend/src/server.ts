import express, { type ErrorRequestHandler, type Request, type Response } from "express";
import { createAccounts, parseAccountPatch, parseNewAccount } from "./accounts.js";
import { adminConfig, createAdmin } from "./admin.js";
import { adminSiteUrl } from "./admin-site.js";
import { createAuth, today } from "./auth.js";
import { createEmailAuth } from "./email-auth.js";
import { createMailer, mailConfig } from "./mailer.js";
import { createGoogleAuth, googleConfig } from "./google.js";
import { parseProfilePatch } from "./people.js";
import { createBudgets, parseBudgetPatch, parseNewBudget } from "./budgets.js";
import { createCards, parseCardPatch, parseNewCard, parseNewPayment } from "./cards.js";
import { createCategories, parseCategoryPatch, parseNewCategory } from "./categories.js";
import { createPool } from "./db.js";
import { createRecurrences, parseNewRecurrence, parseRecurrencePatch } from "./recurrences.js";
import { createFinanceQueries } from "./finance.js";
import { createDebts, parseDebt, parseDebtPayment } from "./debts.js";
import { createTransfers, parseTransfer } from "./transfers.js";
import {
  createInvestments, parseAssetPatch, parseInvestmentAccountPatch, parseNewAsset, parseNewInvestmentAccount,
} from "./investments.js";
import { HttpError, invalid, notFound } from "./http.js";
import {
  createTransactions, parseNewTransaction, parseSourceFilter, parseTransactionPatch,
} from "./transactions.js";
import { isId, parseBody, parseMonth } from "./validation.js";

const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? "127.0.0.1";
const timeZone = process.env.APP_TIME_ZONE ?? "America/Manaus";
new Intl.DateTimeFormat("pt-BR", { timeZone });

const pool = createPool();
pool.on("error", (error) => console.error("Conexão ociosa do PostgreSQL:", error.name));
const auth = createAuth(pool, process.env.SESSION_SECRET ?? "", {
  onRegistered: (userId) => emailAuth.sendVerification(userId),
  isReserved: (email) => admin.isReserved(email),
  adminLogin: async (email, password, request, response) => {
    if (!admin.isReserved(email)) return false;
    await admin.passwordStep(password, request, response);
    return true;
  },
});
const emailAuth = createEmailAuth(pool, createMailer(mailConfig()), auth);
const admin = createAdmin(pool, auth, emailAuth.sendVerification, adminConfig(), timeZone, adminSiteUrl());
const google = createGoogleAuth(pool, auth, today, googleConfig());
const finance = createFinanceQueries(pool, timeZone);
const accounts = createAccounts(pool);
const categories = createCategories(pool);
const transactions = createTransactions(pool, timeZone);
const cards = createCards(pool, timeZone);
const budgets = createBudgets(pool, timeZone);
const recurrences = createRecurrences(pool, timeZone);
const investments = createInvestments(pool);
const transfers = createTransfers(pool);
const debts = createDebts(pool);

const app = express();
app.disable("x-powered-by");
app.use((_request, response, next) => {
  response.set("Cache-Control", "private, no-store");
  next();
});
app.use(express.json({ limit: "8kb" }));

app.get("/health", async (_request, response) => {
  await pool.query("SELECT id FROM app_users LIMIT 0");
  response.json({ status: "ok" });
});
app.post("/v1/auth/register", auth.register);
app.post("/v1/auth/login", auth.login);
app.post("/v1/auth/logout", auth.logout);
app.get("/v1/auth/google", (_request, response) => {
  response.json(google.status());
});
app.post("/v1/auth/google/start", (_request, response) => {
  response.json(google.start());
});
app.post("/v1/auth/google/callback", google.callback);
app.post("/v1/auth/google/register", google.register);
app.post("/v1/auth/google/link", google.link);
app.post("/v1/admin/login/totp", admin.totpStep);
app.post("/v1/admin/login/site", admin.siteStep);
app.post("/v1/admin/logout", async (request, response) => {
  await admin.logout(request, response);
});

/** Rotas do painel: só com a sessão do administrador. A sessão de usuário não serve aqui. */
function adminOnly(load: (request: Request) => unknown, status = 200) {
  return async (request: Request, response: Response) => {
    if (!(await admin.session(request))) {
      response.status(401).json({ error: "Sessão de administrador inválida." });
      return;
    }
    const result = await load(request);
    if (status === 204) response.status(204).end();
    else response.status(status).json(result);
  };
}
app.get("/v1/admin/session", adminOnly(() => ({ admin: true })));
app.get("/v1/admin/overview", adminOnly(() => admin.overview()));
app.get("/v1/admin/users", adminOnly((request) => admin.users(request)));
app.get("/v1/admin/users/:id", adminOnly((request) => admin.user(request)));
app.post("/v1/admin/users/:id/block", adminOnly((request) => admin.block(request), 204));
app.post("/v1/admin/users/:id/unblock", adminOnly((request) => admin.unblock(request), 204));
app.delete("/v1/admin/users/:id/sessions", adminOnly((request) => admin.revokeSessions(request), 204));
app.post("/v1/admin/users/:id/resend-verification", adminOnly((request) => admin.resendVerification(request), 204));
app.get("/v1/admin/audit", adminOnly((request) => admin.auditLog(request)));
app.post("/v1/auth/email/verify", async (request, response) => {
  response.json(await emailAuth.verify(request));
});
app.post("/v1/auth/password/forgot", async (request, response) => {
  response.json(await emailAuth.forgot(request));
});
app.post("/v1/auth/password/reset/check", async (request, response) => {
  response.json(await emailAuth.checkReset(request));
});
app.post("/v1/auth/password/reset", emailAuth.reset);

type Session = NonNullable<Awaited<ReturnType<typeof auth.getSession>>>;

/**
 * Exige sessão válida; a resposta é o valor retornado, com 204 sem corpo quando indicado.
 * Antes de cada leitura, lança as ocorrências de recorrências que já chegaram.
 */
function authenticated(load: (session: Session, request: Request) => unknown, status = 200) {
  return async (request: Request, response: Response) => {
    const session = await auth.getSession(request);
    if (!session) {
      response.status(401).json({ error: "Sessão inválida." });
      return;
    }
    if (request.method === "GET" && !request.path.startsWith("/v1/auth/")) {
      await recurrences.materialize(session.userId);
    }
    const result = await load(session, request);
    if (status === 204) response.status(204).end();
    else response.status(status).json(result);
  };
}

function routeId(request: Request, message: string, param = "id") {
  const id = String(request.params[param]);
  return isId(id) ? id.toLowerCase() : notFound(message);
}
const accountId = (request: Request) => routeId(request, "Conta não encontrada.");
const transactionId = (request: Request) => routeId(request, "Lançamento não encontrado.");
const categoryId = (request: Request) => routeId(request, "Categoria não encontrada.");
const cardId = (request: Request) => routeId(request, "Cartão não encontrado.");
const budgetId = (request: Request) => routeId(request, "Orçamento não encontrado.");
const recurrenceId = (request: Request) => routeId(request, "Recorrência não encontrada.");
const paymentId = (request: Request) => routeId(request, "Pagamento não encontrado.", "paymentId");
const investmentId = (request: Request) => routeId(request, "Conta de investimento não encontrada.");
const assetId = (request: Request) => routeId(request, "Ativo não encontrado.");
const movementId = (request: Request) => routeId(request, "Movimentação não encontrada.");
const transferId = (request: Request) => routeId(request, "Transferência não encontrada.");
const debtId = (request: Request) => routeId(request, "Dívida não encontrada.");

app.get("/v1/auth/session", authenticated(({ userId, email }) => ({ userId, email })));
app.delete("/v1/auth/me", auth.deleteAccount);
app.delete("/v1/auth/google", authenticated((session) => google.unlink(session), 204));
app.post("/v1/auth/password", authenticated((session, request) => auth.changePassword(session, request), 204));
app.post("/v1/auth/email/resend", authenticated((session, request) => emailAuth.resend(session, request), 204));
app.post("/v1/auth/email/change", authenticated((session, request) => emailAuth.requestChange(session, request), 204));
app.delete("/v1/auth/email/change", authenticated((session) => emailAuth.cancelChange(session), 204));
app.post("/v1/auth/email/secondary", authenticated((session, request) => emailAuth.setSecondary(session, request), 204));
app.delete("/v1/auth/email/secondary", authenticated((session) => emailAuth.removeSecondary(session), 204));
app.get("/v1/auth/sessions", authenticated((session) => auth.listSessions(session)));
app.delete("/v1/auth/sessions", authenticated((session, request) => (
  request.query.scope === "others"
    ? auth.revokeOtherSessions(session)
    : invalid("Use scope=others para encerrar as outras sessões.")
), 204));
app.delete("/v1/auth/sessions/:id", authenticated(({ userId }, request) => (
  auth.revokeSession(userId, routeId(request, "Sessão não encontrada."))
), 204));
app.get("/v1/auth/me", authenticated(({ userId }) => auth.me(userId)));
app.patch("/v1/auth/me", authenticated(({ userId }, request) => (
  auth.updateProfile(userId, parseProfilePatch(parseBody(request.body)))
)));
app.get("/v1/dashboard", authenticated(({ userId }, request) => finance.dashboard(userId, parseMonth(request.query.month))));

app.get("/v1/budgets", authenticated(({ userId }, request) => budgets.month(userId, parseMonth(request.query.month))));
app.post("/v1/budgets", authenticated(({ userId }, request) => (
  budgets.create(userId, parseNewBudget(parseBody(request.body)))
), 201));
app.post("/v1/budgets/copy", authenticated(({ userId }, request) => {
  const month = parseMonth(parseBody(request.body).month);
  return month ? budgets.copyPrevious(userId, month) : invalid("Informe o mês no formato AAAA-MM.");
}));
app.patch("/v1/budgets/:id", authenticated(({ userId }, request) => (
  budgets.update(userId, budgetId(request), parseBudgetPatch(parseBody(request.body)))
)));
app.delete("/v1/budgets/:id", authenticated(({ userId }, request) => (
  budgets.remove(userId, budgetId(request))
), 204));

app.get("/v1/categories", authenticated(({ userId }) => categories.list(userId)));
app.post("/v1/categories", authenticated(({ userId }, request) => (
  categories.create(userId, parseNewCategory(parseBody(request.body)))
), 201));
app.patch("/v1/categories/:id", authenticated(({ userId }, request) => (
  categories.update(userId, categoryId(request), parseCategoryPatch(parseBody(request.body)))
)));
app.delete("/v1/categories/:id", authenticated(({ userId }, request) => (
  categories.remove(userId, categoryId(request))
), 204));

app.get("/v1/accounts", authenticated(({ userId }) => accounts.list(userId)));
app.post("/v1/accounts", authenticated(({ userId }, request) => (
  accounts.create(userId, parseNewAccount(parseBody(request.body)))
), 201));
app.patch("/v1/accounts/:id", authenticated(({ userId }, request) => (
  accounts.update(userId, accountId(request), parseAccountPatch(parseBody(request.body)))
)));
app.delete("/v1/accounts/:id", authenticated(({ userId }, request) => (
  accounts.remove(userId, accountId(request))
), 204));

app.get("/v1/cards", authenticated(({ userId }) => cards.list(userId)));
app.post("/v1/cards", authenticated(({ userId }, request) => (
  cards.create(userId, parseNewCard(parseBody(request.body)))
), 201));
app.patch("/v1/cards/:id", authenticated(({ userId }, request) => (
  cards.update(userId, cardId(request), parseCardPatch(parseBody(request.body)))
)));
app.delete("/v1/cards/:id", authenticated(({ userId }, request) => (
  cards.remove(userId, cardId(request))
), 204));
app.get("/v1/cards/:id/invoice", authenticated(({ userId }, request) => (
  cards.invoice(userId, cardId(request), parseMonth(request.query.month))
)));
app.post("/v1/cards/:id/payments", authenticated(({ userId }, request) => (
  cards.pay(userId, cardId(request), parseNewPayment(parseBody(request.body)))
), 201));
app.delete("/v1/cards/:id/payments/:paymentId", authenticated(({ userId }, request) => (
  cards.removePayment(userId, cardId(request), paymentId(request))
), 204));

app.get("/v1/investments", authenticated(({ userId }) => investments.summary(userId)));
app.post("/v1/investments", authenticated(({ userId }, request) => (
  investments.createAccount(userId, parseNewInvestmentAccount(parseBody(request.body)))
), 201));
app.get("/v1/investments/:id", authenticated(({ userId }, request) => investments.detail(userId, investmentId(request))));
app.patch("/v1/investments/:id", authenticated(({ userId }, request) => (
  investments.updateAccount(userId, investmentId(request), parseInvestmentAccountPatch(parseBody(request.body)))
)));
app.delete("/v1/investments/:id", authenticated(({ userId }, request) => (
  investments.removeAccount(userId, investmentId(request))
), 204));
app.post("/v1/investments/:id/assets", authenticated(({ userId }, request) => (
  investments.createAsset(userId, investmentId(request), parseNewAsset(parseBody(request.body)))
), 201));
app.patch("/v1/investment-assets/:id", authenticated(({ userId }, request) => (
  investments.updateAsset(userId, assetId(request), parseAssetPatch(parseBody(request.body)))
)));
app.delete("/v1/investment-assets/:id", authenticated(({ userId }, request) => (
  investments.removeAsset(userId, assetId(request))
), 204));
app.post("/v1/investment-assets/:id/movements", authenticated(({ userId }, request) => (
  investments.addMovement(userId, assetId(request), parseBody(request.body))
), 201));
app.post("/v1/investment-assets/:id/value", authenticated(({ userId }, request) => (
  investments.updateValue(userId, assetId(request), parseBody(request.body))
)));
app.delete("/v1/investment-movements/:id", authenticated(({ userId }, request) => (
  investments.removeMovement(userId, movementId(request))
)));

app.get("/v1/transfers", authenticated(({ userId }, request) => {
  const account = request.query.account;
  if (account !== undefined && !isId(account)) invalid("Conta inválida.");
  return transfers.recent(userId, account === undefined ? null : String(account).toLowerCase());
}));
app.post("/v1/transfers", authenticated(({ userId }, request) => (
  transfers.create(userId, parseTransfer(parseBody(request.body)))
), 201));
app.patch("/v1/transfers/:id", authenticated(({ userId }, request) => (
  transfers.update(userId, transferId(request), parseTransfer(parseBody(request.body)))
)));
app.delete("/v1/transfers/:id", authenticated(({ userId }, request) => (
  transfers.remove(userId, transferId(request))
), 204));

app.get("/v1/debts", authenticated(({ userId }) => debts.list(userId)));
app.post("/v1/debts", authenticated(({ userId }, request) => (
  debts.create(userId, parseDebt(parseBody(request.body)))
), 201));
app.patch("/v1/debts/:id", authenticated(({ userId }, request) => (
  debts.update(userId, debtId(request), parseDebt(parseBody(request.body)))
)));
app.delete("/v1/debts/:id", authenticated(({ userId }, request) => (
  debts.remove(userId, debtId(request))
), 204));
app.post("/v1/debts/:id/payments", authenticated(({ userId }, request) => (
  debts.pay(userId, debtId(request), parseDebtPayment(parseBody(request.body)))
), 201));
app.delete("/v1/debts/:id/payments/:paymentId", authenticated(({ userId }, request) => (
  debts.removePayment(userId, debtId(request), paymentId(request))
), 204));

app.get("/v1/recurrences", authenticated(({ userId }) => recurrences.list(userId)));
app.post("/v1/recurrences", authenticated(({ userId }, request) => (
  recurrences.create(userId, parseNewRecurrence(parseBody(request.body)))
), 201));
app.patch("/v1/recurrences/:id", authenticated(({ userId }, request) => (
  recurrences.update(userId, recurrenceId(request), parseRecurrencePatch(parseBody(request.body)))
)));
app.delete("/v1/recurrences/:id", authenticated(({ userId }, request) => (
  recurrences.remove(userId, recurrenceId(request))
), 204));

app.get("/v1/transactions", authenticated(({ userId }, request) => (
  transactions.month(userId, parseMonth(request.query.month), parseSourceFilter(request.query))
)));
app.post("/v1/transactions", authenticated(({ userId }, request) => (
  transactions.create(userId, parseNewTransaction(parseBody(request.body)))
), 201));
app.patch("/v1/transactions/:id", authenticated(({ userId }, request) => (
  transactions.update(userId, transactionId(request), parseTransactionPatch(parseBody(request.body)))
)));
app.delete("/v1/transactions/:id", authenticated(({ userId }, request) => (
  transactions.remove(userId, transactionId(request), request.query.scope === "installments")
), 204));

const handleError: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof HttpError) {
    if (error.retryAfter) response.set("Retry-After", String(error.retryAfter));
    response.status(error.status).json({ error: error.message });
    return;
  }
  if (error.type === "entity.parse.failed" || error.type === "entity.too.large") {
    response.status(error.status).json({ error: "Requisição inválida." });
    return;
  }
  console.error("Erro na API:", error.code ?? error.name);
  response.status(503).json({ error: "Serviço temporariamente indisponível." });
};
app.use(handleError);

const server = app.listen(port, host, () => console.log(`API Meu Bolso em ${host}:${port}`));
function shutdown() {
  server.close(() => {
    void pool.end().catch((error: Error) => {
      console.error("Falha ao encerrar o pool:", error.name);
      process.exitCode = 1;
    });
  });
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
