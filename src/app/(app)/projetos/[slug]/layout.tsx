import { notFound } from "next/navigation";
import { ProjectThemeStyle } from "@/components/projects/project-theme";
import { projectBySlug } from "@/config/featured";

export default async function ProjectLayout({ children, params }: LayoutProps<"/projetos/[slug]">) {
  const project = projectBySlug((await params).slug);
  if (!project) notFound();
  return (
    <>
      <ProjectThemeStyle project={project} />
      {children}
    </>
  );
}
