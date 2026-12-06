import { prisma } from "@workspace/db";

/** The Projects of the token's Organization, newest first. */
export async function listAgentProjects(
  { organizationId }: { organizationId: string },
  db: typeof prisma = prisma,
) {
  const projects = await db.project.findMany({
    where: { organizationId },
    select: { publicId: true, name: true, domain: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });

  return projects.map((project) => ({
    publicId: project.publicId,
    name: project.name,
    domain: project.domain,
    createdAt: project.createdAt.toISOString(),
  }));
}

export type ListAgentProjectsOutput = Awaited<
  ReturnType<typeof listAgentProjects>
>;
