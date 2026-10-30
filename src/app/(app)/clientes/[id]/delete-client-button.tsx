"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteClient } from "@/server/record-actions";

export function DeleteClientButton({ clientId, name }: { clientId: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      className="h-10 text-destructive"
      disabled={pending}
      onClick={() =>
        start(async () => {
          if (!confirm(`Excluir o cliente "${name}"? Só é possível se ele não tiver credenciais nem projetos.`)) return;
          const r = await deleteClient(clientId);
          if (r && !r.ok) toast.error(r.message ?? "Falha ao excluir");
        })
      }
    >
      <Trash2 /> <span className="sr-only sm:not-sr-only">Excluir</span>
    </Button>
  );
}
