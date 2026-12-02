import { brazilianStates } from "@/lib/brazil";

export function StateSelect({ id, defaultValue, className }: { id: string; defaultValue?: string; className?: string }) {
  return (
    <select id={id} name="state" required defaultValue={defaultValue ?? ""} className={className}>
      <option value="" disabled>UF</option>
      {brazilianStates.map(([code, name]) => (
        <option key={code} value={code} title={name}>{code}</option>
      ))}
    </select>
  );
}
