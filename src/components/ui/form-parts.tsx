import type { ReactNode } from "react";
import type { FormState } from "@/types/finance";
import { fieldClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

export function FormError({ state }: { state: FormState }) {
  return state && "error" in state ? (
    <p className="text-sm text-red-600" role="alert">
      {state.error}
    </p>
  ) : null;
}

export function SubmitButton({ pending }: { pending: boolean }) {
  return (
    <button type="submit" disabled={pending} className={cn(primaryButtonClass, "w-full")}>
      {pending ? "Salvando…" : "Salvar"}
    </button>
  );
}

/** Campo de valor em reais que aceita "1.234,56" ou "1234.56". */
export function MoneyField({ id, name, label, defaultValue, required = true, allowNegative = false, hint }: {
  id: string;
  name: string;
  label: ReactNode;
  defaultValue?: string;
  required?: boolean;
  allowNegative?: boolean;
  hint?: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={labelClass}>{label}</label>
      <input
        id={id}
        name={name}
        inputMode="decimal"
        autoComplete="off"
        required={required}
        placeholder="0,00"
        pattern={`\\s*${allowNegative ? "-?" : ""}\\d{1,3}(\\.?\\d{3})*([,.]\\d{1,2})?\\s*`}
        title="Use até duas casas decimais, por exemplo 1.234,56"
        defaultValue={defaultValue}
        className={fieldClass}
      />
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}
