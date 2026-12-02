import { compare, hash } from "bcryptjs";
import type { CookieOptions, Request, Response } from "express";
import { SignJWT, jwtVerify } from "jose";
import type { Pool } from "pg";
import { maxPasswordBytes, passwordProblem } from "./passwords.js";

const cookieName = "mb_session";
const sessionSeconds = 7 * 24 * 60 * 60;
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};
const issuer = "meu-bolso-api";
const audience = "meu-bolso-web";

interface User {
  id: string;
  email: string;
}

export function createAuth(pool: Pool, secret: string) {
  if (Buffer.byteLength(secret) < 32) {
    throw new Error("SESSION_SECRET deve ter pelo menos 32 bytes.");
  }
  const key = new TextEncoder().encode(secret);
  const dummyHash = hash("dummy-password-for-login-timing", 12);

  async function setSession(response: Response, user: User, status: number) {
    const token = await new SignJWT({ email: user.email })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime(`${sessionSeconds}s`)
      .sign(key);
    response.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionSeconds * 1000 });
    response.status(status).json({ userId: user.id, email: user.email });
  }

  function credentials(request: Request) {
    const email = typeof request.body?.email === "string" ? request.body.email.trim().toLowerCase() : "";
    const password = typeof request.body?.password === "string" ? request.body.password : "";
    return { email, password };
  }

  return {
    async register(request: Request, response: Response) {
      const { email, password } = credentials(request);
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        response.status(400).json({ error: "Informe um e-mail válido." });
        return;
      }
      const problem = passwordProblem(password, email);
      if (problem) {
        response.status(400).json({ error: problem });
        return;
      }
      const { rows: [user] } = await pool.query<User>(`
        INSERT INTO app_users (email, password_hash)
        VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id, email
      `, [email, await hash(password, 12)]);
      if (!user) {
        response.status(409).json({ error: "Este e-mail já está cadastrado." });
        return;
      }
      await setSession(response, user, 201);
    },

    async login(request: Request, response: Response) {
      const { email, password } = credentials(request);
      if (!email || !password || email.length > 254 || Buffer.byteLength(password) > maxPasswordBytes) {
        response.status(400).json({ error: "Informe e-mail e senha válidos." });
        return;
      }
      const { rows: [user] } = await pool.query<User & { password_hash: string }>(
        "SELECT id, email, password_hash FROM app_users WHERE email = $1",
        [email],
      );
      const valid = await compare(password, user?.password_hash ?? await dummyHash);
      if (!user || !valid) {
        response.status(401).json({ error: "E-mail ou senha inválidos." });
        return;
      }
      await setSession(response, user, 200);
    },

    logout(_request: Request, response: Response) {
      response.cookie(cookieName, "", { ...cookieOptions, maxAge: 0 });
      response.status(204).end();
    },

    async getSession(request: Request) {
      const token = request.headers.cookie?.match(/(?:^|;\s*)mb_session=([\w.-]+)(?:;|$)/)?.[1];
      if (!token) return null;
      try {
        const { payload } = await jwtVerify(token, key, {
          algorithms: ["HS256"],
          issuer,
          audience,
          requiredClaims: ["exp", "sub", "email"],
        });
        if (typeof payload.email === "string" && payload.sub) {
          return { userId: payload.sub, email: payload.email };
        }
      } catch {
        return null;
      }
      return null;
    },
  };
}
