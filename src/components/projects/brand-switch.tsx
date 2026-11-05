"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { Logo, LogoMark } from "@/components/brand/logo";
import { projectBySlug } from "@/config/featured";
import { cn } from "@/lib/utils";

/** Projeto aberto (pela URL /projetos/<slug>), se houver. */
function useCurrentProject() {
  const pathname = usePathname();
  const slug = pathname.match(/^\/projetos\/([^/?#]+)/)?.[1];
  return slug ? projectBySlug(slug) : undefined;
}

function ProjectMark({ className }: { className?: string }) {
  const project = useCurrentProject()!;
  if (project.logo) {
    return (
      <Image src={project.logo} alt="" width={128} height={128} className={cn("size-8 shrink-0 rounded-full bg-white object-contain", className)} />
    );
  }
  const Icon = project.icon;
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", className)} style={{ background: project.theme.primary, color: project.theme.primaryForeground }}>
      <Icon className="size-1/2" />
    </span>
  );
}

/** Logo do menu lateral: do projeto quando um projeto está aberto; senão, MKTCenter. */
export function BrandLogo() {
  const project = useCurrentProject();
  if (!project) return <Logo />;
  return (
    <div className="flex items-center gap-2.5">
      <ProjectMark className="size-10" />
      <div className="min-w-0 leading-none">
        <div className="truncate font-heading text-[0.9375rem] font-extrabold">{project.short}</div>
        <div className="mt-1 truncate text-[0.625rem] font-semibold tracking-[0.2em] text-sidebar-muted uppercase">
          {project.title === project.short ? "Projeto" : project.title}
        </div>
      </div>
    </div>
  );
}

/** Marca pequena do topo (celular). */
export function BrandMark({ className }: { className?: string }) {
  const project = useCurrentProject();
  return project ? <ProjectMark className={className} /> : <LogoMark className={className} />;
}
