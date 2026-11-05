"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Campo de PIN de 6 números: um único <input> real (acessível, abre o teclado
 * numérico no celular) por cima de 6 caixas que mostram bolinhas.
 */
export function PinField({
  name,
  label,
  errors,
  autoFocus,
  onComplete,
}: {
  name: string;
  label: string;
  errors?: string[];
  autoFocus?: boolean;
  /** Chamado quando os 6 dígitos são preenchidos (ex.: enviar o formulário). */
  onComplete?: (input: HTMLInputElement) => void;
}) {
  const id = useId();
  const [value, setValue] = useState("");

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <p id={`${id}-hint`} className="sr-only">
        6 números. {value.length} de 6 digitados.
      </p>
      <div className="relative w-full max-w-[21rem] rounded-2xl has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-ring">
        <div className="flex gap-2 sm:gap-2.5" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              className={cn(
                "grid aspect-square min-w-0 flex-1 place-items-center rounded-2xl border-2 bg-card transition-colors",
                i < value.length ? "border-primary" : "border-border",
                i === value.length && "border-primary/50",
                errors?.length && "border-destructive"
              )}
            >
              {i < value.length && <span className="size-3 rounded-full bg-foreground" />}
            </span>
          ))}
        </div>
        <input
          id={id}
          name={name}
          type="password"
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          autoComplete="off"
          autoFocus={autoFocus}
          value={value}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={errors?.length ? `${id}-error ${id}-hint` : `${id}-hint`}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
            setValue(digits);
            if (digits.length === 6) onComplete?.(e.target);
          }}
          className="absolute inset-0 h-full w-full cursor-text opacity-0"
        />
      </div>
      {errors?.length ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}
