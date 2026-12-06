import { addReviewer } from "@/app/_domains/project/_services/add-reviewer";
import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

/**
 * Creates a Reviewer on one of the token Organization's Projects. A Project of
 * another Organization reads as absent.
 */
export async function createAgentReviewer(
  {
    organizationProjects,
    publicId,
    name,
  }: {
    organizationProjects: { id: string; publicId: string }[];
    publicId: string;
    name: string;
  },
  db: typeof prisma = prisma,
) {
  const owned = organizationProjects.find((p) => p.publicId === publicId);
  const project = owned
    ? await db.project.findUnique({
        where: { id: owned.id },
        select: { id: true, domain: true },
      })
    : null;

  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  return addReviewer({ project, name }, db);
}
