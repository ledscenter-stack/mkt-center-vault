"use client";

import { useState } from "react";
import { Accessibility, Moon, RotateCcw, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  A11Y_COOKIE,
  DEFAULT_A11Y,
  a11yAttributes,
  parseA11y,
  serializeA11y,
  type A11yPrefs,
  type TextSize,
} from "@/lib/a11y";
import { cn } from "@/lib/utils";

/** Troca rápida entre claro e escuro (o rótulo falado acompanha o tema atual sem depender de JS). */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-11"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Moon className="size-5 dark:hidden" />
      <Sun className="hidden size-5 dark:block" />
      <span className="sr-only dark:hidden">Ativar tema escuro</span>
      <span className="hidden dark:block dark:sr-only">Ativar tema claro</span>
    </Button>
  );
}

/** Botão "Acessibilidade": tema, tamanho do texto, alto contraste e menos movimento. */
export function AccessibilityMenu() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11">
          <Accessibility className="size-5" />
          <span className="sr-only">Acessibilidade e tema</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Acessibilidade</DialogTitle>
          <DialogDescription>
            Ajuste a tela do seu jeito. As escolhas ficam salvas neste aparelho.
          </DialogDescription>
        </DialogHeader>
        <AccessibilityOptions />
      </DialogContent>
    </Dialog>
  );
}

function readPrefs(): A11yPrefs {
  const raw = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${A11Y_COOKIE}=`))
    ?.split("=")[1];
  return parseA11y(raw);
}

function applyPrefs(p: A11yPrefs) {
  const html = document.documentElement;
  for (const [attr, value] of Object.entries(a11yAttributes(p))) {
    if (value) html.setAttribute(attr, value);
    else html.removeAttribute(attr);
  }
  document.cookie = `${A11Y_COOKIE}=${serializeA11y(p)}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
}

const THEMES = [
  { value: "light", label: "Claro" },
  { value: "dark", label: "Escuro" },
  { value: "system", label: "Igual ao aparelho" },
];

const TEXT_SIZES: { value: TextSize; label: string; sample: string }[] = [
  { value: "normal", label: "Normal", sample: "text-base" },
  { value: "grande", label: "Grande", sample: "text-lg" },
  { value: "maior", label: "Muito grande", sample: "text-xl" },
];

function AccessibilityOptions() {
  const { theme, setTheme } = useTheme();
  // Só roda com o diálogo aberto (no navegador), então pode ler o cookie direto.
  const [prefs, setPrefs] = useState<A11yPrefs>(readPrefs);

  const update = (next: Partial<A11yPrefs>) => {
    const merged = { ...prefs, ...next };
    setPrefs(merged);
    applyPrefs(merged);
  };

  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-base font-semibold">Tema da tela</legend>
        <p className="text-sm text-muted-foreground">
          O tema escuro diminui o brilho. É indicado para quem tem sensibilidade à luz.
        </p>
        <div className="grid grid-cols-3 gap-2">
          {THEMES.map((t) => (
            <Choice key={t.value} name="tema" checked={theme === t.value} onChange={() => setTheme(t.value)}>
              {t.label}
            </Choice>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-base font-semibold">Tamanho do texto</legend>
        <div className="grid grid-cols-3 gap-2">
          {TEXT_SIZES.map((s) => (
            <Choice key={s.value} name="texto" checked={prefs.texto === s.value} onChange={() => update({ texto: s.value })}>
              <span aria-hidden className={cn("block font-bold leading-none", s.sample)}>
                Aa
              </span>
              {s.label}
            </Choice>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <Toggle
          checked={prefs.contraste}
          onChange={(v) => update({ contraste: v })}
          label="Alto contraste"
          description="Textos mais escuros, bordas mais fortes e cores mais nítidas."
        />
        <Toggle
          checked={prefs.movimento}
          onChange={(v) => update({ movimento: v })}
          label="Reduzir movimento"
          description="Desliga animações e efeitos de transição. Ajuda em caso de fotossensibilidade ou tontura."
        />
      </div>

      <Button
        type="button"
        variant="outline"
        className="h-11"
        onClick={() => {
          setTheme("system");
          update(DEFAULT_A11Y);
        }}
      >
        <RotateCcw /> Voltar ao padrão
      </Button>
    </div>
  );
}

function Choice({
  name,
  checked,
  onChange,
  children,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 px-2 py-2 text-center text-sm font-medium",
        "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
        checked ? "border-primary bg-accent text-accent-foreground" : "border-border hover:bg-muted"
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      {children}
    </label>
  );
}

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-4 rounded-xl border-2 border-border px-4 py-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring">
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold">{label}</span>
        <span className="block text-sm text-muted-foreground">{description}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full border-2 transition-colors",
          checked ? "border-primary bg-primary" : "border-muted-foreground bg-muted"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-5 rounded-full transition-all",
            checked ? "left-[calc(100%-1.375rem)] bg-primary-foreground" : "left-0.5 bg-muted-foreground"
          )}
        />
      </span>
    </label>
  );
}
