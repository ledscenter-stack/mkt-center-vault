"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Mostra um link sensível com botões de copiar e compartilhar (WhatsApp etc.). */
export function CopyLink({ link, shareText }: { link: string; shareText?: string }) {
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  async function copy() {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-muted/50 p-3">
      <code className="block max-h-20 overflow-auto font-mono text-xs break-all select-all">{link}</code>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={copy} className="h-10 flex-1 sm:h-8">
          {copied ? <Check /> : <Copy />} {copied ? "Copiado" : "Copiar link"}
        </Button>
        {canShare && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-10 flex-1 sm:h-8"
            onClick={() => navigator.share({ text: shareText, url: link }).catch(() => {})}
          >
            <Share2 /> Compartilhar
          </Button>
        )}
      </div>
    </div>
  );
}
