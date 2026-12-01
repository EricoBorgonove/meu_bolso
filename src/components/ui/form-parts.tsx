import type { FormState } from "@/types/finance";
import { primaryButtonClass } from "@/components/ui/styles";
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
