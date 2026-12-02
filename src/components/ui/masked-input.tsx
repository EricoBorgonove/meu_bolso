"use client";

import { useState, type InputHTMLAttributes } from "react";

/** Campo que formata o texto enquanto se digita, como CPF e celular. A API aceita com ou sem pontuação. */
export function MaskedInput({ format, defaultValue = "", ...props }: Omit<
  InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "defaultValue"
> & { format: (value: string) => string; defaultValue?: string }) {
  const [value, setValue] = useState(format(defaultValue));
  return <input {...props} inputMode="numeric" value={value} onChange={(event) => setValue(format(event.target.value))} />;
}
