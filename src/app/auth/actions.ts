"use server";

import { redirect } from "next/navigation";
import { clearSession, setSession } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AppUserRow } from "@/types/database";

export type AuthFormState = { error: string } | null;

export async function loginAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Preencha e-mail e senha." };
  }

  const admin = createAdminClient();
  const { data: raw, error } = await admin
    .from("app_users")
    .select("id, email, password_hash")
    .eq("email", email)
    .maybeSingle();

  const user = raw as Pick<AppUserRow, "id" | "email" | "password_hash"> | null;

  if (error || !user) {
    return { error: "E-mail ou senha inválidos." };
  }

  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) {
    return { error: "E-mail ou senha inválidos." };
  }

  await setSession(user.id, user.email);
  redirect("/dashboard");
}

export async function registerAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (!email || !password) {
    return { error: "Preencha todos os campos." };
  }
  if (password.length < 8) {
    return { error: "A senha deve ter pelo menos 8 caracteres." };
  }
  if (password !== confirm) {
    return { error: "As senhas não coincidem." };
  }

  const admin = createAdminClient();
  const password_hash = await hashPassword(password);

  const { data: createdRaw, error } = await admin
    .from("app_users")
    .insert({ email, password_hash })
    .select("id, email")
    .maybeSingle();

  const created = createdRaw as Pick<AppUserRow, "id" | "email"> | null;

  if (error) {
    if (error.code === "23505") {
      return { error: "Este e-mail já está cadastrado." };
    }
    return { error: error.message };
  }

  if (!created) {
    return { error: "Não foi possível criar a conta." };
  }

  await setSession(created.id, created.email);
  redirect("/dashboard");
}

export async function logoutAction() {
  await clearSession();
  redirect("/auth/login");
}
