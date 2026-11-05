"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText, Film, ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import {
  MEDIA_BUCKET,
  MEDIA_CATEGORIES,
  MEDIA_MAX_BYTES,
  safeFileName,
  type MediaCategory,
  type MediaItem,
} from "@/lib/media-kit";
import { deleteMediaFile, recordMediaUploads } from "@/server/media-actions";
import { cn } from "@/lib/utils";

const formatSize = (bytes: number) =>
  bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export function MediaKit({ clientId, items, canEdit }: { clientId: string; items: MediaItem[]; canEdit: boolean }) {
  const [category, setCategory] = useState<MediaCategory>("logos");
  const [uploading, setUploading] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function upload(files: FileList | File[]) {
    const list = Array.from(files);
    if (!list.length) return;
    const supabase = createClient();
    const done: string[] = [];
    for (const file of list) {
      if (file.size > MEDIA_MAX_BYTES) {
        toast.error(`${file.name}: maior que 50 MB (limite do plano grátis).`);
        continue;
      }
      setUploading(file.name);
      const path = `${clientId}/${category}/${Date.now()}-${safeFileName(file.name)}`;
      const { error } = await supabase.storage
        .from(MEDIA_BUCKET)
        .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
      if (error) toast.error(`${file.name}: ${error.message.includes("mime") ? "tipo de arquivo não permitido" : "falha no envio"}`);
      else done.push(path);
    }
    setUploading(null);
    if (done.length) {
      await recordMediaUploads(clientId, done);
      toast.success(`${done.length} arquivo(s) enviado(s).`);
      router.refresh();
    }
  }

  const grouped = MEDIA_CATEGORIES.map((c) => ({ ...c, files: items.filter((i) => i.category === c.id) }));
  const fullKit = items.find((i) => i.category === "documentos" && i.name.toLowerCase().endsWith(".zip"));

  return (
    <div className="flex flex-col gap-5">
      {fullKit?.downloadUrl && (
        <a
          href={fullKit.downloadUrl}
          className="flex items-center gap-3 rounded-2xl bg-primary px-4 py-4 text-primary-foreground shadow-sm transition active:scale-[0.99] hover:bg-primary/90"
        >
          <Download className="size-6 shrink-0" />
          <span className="min-w-0">
            <span className="block text-base font-bold">Baixar mídia kit completo</span>
            <span className="block truncate text-xs opacity-90">
              Todos os arquivos em um ZIP · {formatSize(fullKit.size)}
            </span>
          </span>
        </a>
      )}
      {canEdit && (
        <section className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/[0.06]">
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {MEDIA_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                aria-pressed={category === c.id}
                className={cn(
                  "h-11 shrink-0 rounded-full px-3.5 text-sm font-medium ring-1 ring-foreground/[0.08]",
                  category === c.id ? "bg-primary text-primary-foreground ring-primary" : "bg-card hover:bg-accent"
                )}
              >
                {c.label.split(" (")[0]}
              </button>
            ))}
          </div>
          <p className="sr-only" role="status" aria-live="polite">
            {uploading ? `Enviando ${uploading}` : ""}
          </p>
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void upload(e.dataTransfer.files);
            }}
            disabled={Boolean(uploading)}
            className={cn(
              "flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
              dragging ? "border-primary bg-accent" : "border-border hover:bg-muted/60"
            )}
          >
            {uploading ? (
              <>
                <Loader2 className="size-6 animate-spin text-primary" />
                <span className="text-sm">Enviando {uploading}…</span>
              </>
            ) : (
              <>
                <Upload className="size-6 text-primary" />
                <span className="text-sm font-medium">
                  Toque para escolher ou arraste arquivos para{" "}
                  <strong>{MEDIA_CATEGORIES.find((c) => c.id === category)?.label}</strong>
                </span>
                <span className="text-xs text-muted-foreground">
                  Imagens, vídeos, PDF, ZIP, PSD/AI · até 50 MB por arquivo
                </span>
              </>
            )}
          </button>
          <input
            ref={input}
            type="file"
            multiple
            hidden
            accept="image/*,video/*,application/pdf,.zip,.psd,.ai,.eps"
            onChange={(e) => {
              if (e.target.files) void upload(e.target.files);
              e.target.value = "";
            }}
          />
        </section>
      )}

      {items.length === 0 ? (
        <div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed bg-muted/40 px-6 py-8 text-center">
          <ImageIcon className="size-6 text-muted-foreground" />
          <div className="text-sm font-medium">Mídia kit vazio</div>
          <p className="max-w-xs text-xs text-muted-foreground">
            Logos, mascotes, posts, vídeos e artes deste projeto aparecem aqui.
          </p>
        </div>
      ) : (
        grouped
          .filter((g) => g.files.length)
          .map((g) => (
            <section key={g.id} className="flex flex-col gap-2">
              <h3 className="text-[0.9375rem] font-semibold">
                {g.label} <span className="text-muted-foreground">({g.files.length})</span>
              </h3>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
                {g.files.map((f) => (
                  <li key={f.path} className="flex flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/[0.06]">
                    <Preview item={f} />
                    <div className="flex items-center gap-1 p-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium" title={f.name}>
                          {f.name}
                        </div>
                        <div className="text-[0.6875rem] text-muted-foreground">{formatSize(f.size)}</div>
                      </div>
                      {f.downloadUrl && (
                        <Button asChild variant="ghost" size="icon" className="size-11" aria-label={`Baixar ${f.name}`}>
                          <a href={f.downloadUrl}>
                            <Download className="size-4" />
                          </a>
                        </Button>
                      )}
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-11 text-destructive"
                          aria-label={`Apagar ${f.name}`}
                          disabled={pending}
                          onClick={() =>
                            start(async () => {
                              if (!confirm(`Apagar "${f.name}" do mídia kit?`)) return;
                              const r = await deleteMediaFile(f.path);
                              if (r.ok) toast.success("Arquivo apagado");
                              else toast.error(r.message ?? "Falha ao apagar");
                            })
                          }
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))
      )}
    </div>
  );
}

function Preview({ item }: { item: MediaItem }) {
  const box = "aspect-square w-full bg-[repeating-conic-gradient(var(--muted)_0%_25%,transparent_0%_50%)] bg-[length:16px_16px]";
  if (item.viewUrl && item.mimetype.startsWith("image/")) {
    return (
      <a href={item.viewUrl} target="_blank" rel="noopener noreferrer" className={box}>
        {/* eslint-disable-next-line @next/next/no-img-element -- link temporário do storage */}
        <img src={item.viewUrl} alt={item.name} loading="lazy" className="size-full object-contain p-2" />
      </a>
    );
  }
  if (item.viewUrl && item.mimetype.startsWith("video/")) {
    return (
      <video
        src={item.viewUrl}
        controls
        preload="metadata"
        aria-label={`Vídeo: ${item.name}`}
        className="aspect-square w-full bg-black object-contain"
      />
    );
  }
  const Icon = item.mimetype.startsWith("video/") ? Film : FileText;
  return (
    <a
      href={item.viewUrl ?? "#"}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Abrir ${item.name} (em outra janela)`}
      className="grid aspect-square w-full place-items-center bg-muted text-muted-foreground"
    >
      <Icon className="size-10" />
    </a>
  );
}
