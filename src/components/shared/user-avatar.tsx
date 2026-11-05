import Image from "next/image";
import { AVATARS } from "@/config/policies";
import { cn } from "@/lib/utils";

/** Foto do usuário (config/policies.ts) ou a inicial do nome. */
export function UserAvatar({
  username,
  name,
  highlight = true,
  className,
}: {
  username?: string | null;
  name: string;
  highlight?: boolean;
  className?: string;
}) {
  const src = username ? AVATARS[username] : undefined;
  if (src) {
    return (
      <Image
        src={src}
        alt=""
        width={128}
        height={128}
        className={cn("size-11 shrink-0 rounded-full object-cover ring-2 ring-primary/70", className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full text-base font-bold",
        highlight ? "bg-primary text-primary-foreground" : "bg-muted",
        className
      )}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
