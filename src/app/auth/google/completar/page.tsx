import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth/auth-page";
import { CompleteGoogleForm } from "@/components/auth/google-forms";
import { readTicket } from "@/lib/google";

export const metadata: Metadata = { title: "Complete seu cadastro" };

export default async function CompletarPage() {
  const ticket = await readTicket();
  if (!ticket || ticket.purpose !== "register") redirect("/auth/login?google=expirou");
  return (
    <AuthPage subtitle="Falta pouco: complete seus dados para criar a conta.">
      <CompleteGoogleForm email={ticket.email} name={ticket.name} />
      <p className="text-center text-xs text-slate-600">
        Não é você?{" "}
        <a href="/auth/google" className="font-medium text-emerald-700 hover:underline">Usar outra conta Google</a>
        {" · "}
        <Link href="/auth/login" className="font-medium text-emerald-700 hover:underline">Voltar</Link>
      </p>
    </AuthPage>
  );
}
