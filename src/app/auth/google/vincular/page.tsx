import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth/auth-page";
import { LinkGoogleForm } from "@/components/auth/google-forms";
import { readTicket } from "@/lib/google";

export const metadata: Metadata = { title: "Ligar ao Google" };

export default async function VincularPage() {
  const ticket = await readTicket();
  if (!ticket || ticket.purpose !== "link") redirect("/auth/login?google=expirou");
  return (
    <AuthPage
      subtitle={
        <>
          Já existe uma conta com <strong className="break-all">{ticket.email}</strong>. Digite a senha dela uma vez
          para passar a entrar também com o Google.
        </>
      }
    >
      <LinkGoogleForm />
      <p className="text-center text-xs text-slate-600">
        <Link href="/auth/login" className="font-medium text-emerald-700 hover:underline">Entrar só com a senha</Link>
      </p>
    </AuthPage>
  );
}
