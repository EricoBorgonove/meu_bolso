"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export const MIN_PASSWORD = 10;

const levels = [
  { label: "Muito curta", bar: "bg-red-500", text: "text-red-700" },
  { label: "Fraca", bar: "bg-orange-500", text: "text-orange-700" },
  { label: "Razoável", bar: "bg-amber-500", text: "text-amber-700" },
  { label: "Forte", bar: "bg-emerald-500", text: "text-emerald-700" },
  { label: "Muito forte", bar: "bg-emerald-600", text: "text-emerald-800" },
];

/**
 * Estimativa simples, só para orientar quem digita: comprimento pesa mais que variedade.
 * A API é quem decide, recusando também senhas comuns e as que contêm o e-mail.
 */
function strength(password: string) {
  const length = [...password].length;
  if (length < MIN_PASSWORD) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter((pattern) => pattern.test(password)).length;
  let score = 1;
  if (length >= 14) score += 1;
  if (length >= 18) score += 1;
  if (kinds >= 3) score += 1;
  if (new Set(password.toLowerCase()).size < 6) score = 1;
  return Math.min(score, 4);
}

/** Campo de senha nova com medidor de força. */
export function NewPasswordField({
  id,
  name = "password",
  label = "Senha",
  className,
}: {
  id: string;
  name?: string;
  label?: string;
  className?: string;
}) {
  const [value, setValue] = useState("");
  const level = levels[strength(value)];

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type="password"
        autoComplete="new-password"
        required
        minLength={MIN_PASSWORD}
        maxLength={72}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-describedby={`${id}-hint`}
        className={className}
      />
      {value ? (
        <div className="flex items-center gap-2 pt-1" aria-live="polite">
          <div className="flex h-1.5 flex-1 gap-1">
            {levels.slice(1).map((_, index) => (
              <span
                key={index}
                className={cn("flex-1 rounded-full", index < strength(value) ? level.bar : "bg-slate-200")}
              />
            ))}
          </div>
          <span className={cn("w-20 text-right text-xs font-medium", level.text)}>{level.label}</span>
        </div>
      ) : null}
      <p id={`${id}-hint`} className="text-xs text-slate-500">
        Mínimo de {MIN_PASSWORD} caracteres. Uma frase com algumas palavras é fácil de lembrar e difícil de adivinhar.
      </p>
    </div>
  );
}
