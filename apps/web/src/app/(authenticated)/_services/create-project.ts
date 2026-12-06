import { addProject } from "@/app/_domains/project/_services/add-project";
import { ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

export async function createProject(
  {
    organizationId,
    userId,
    name,
    domain,
  }: {
    organizationId: string;
    userId: string;
    name: string;
    domain: string;
  },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: {
      organizationId,
      userId,
      role: { in: ["owner", "admin"] },
    },
  });

  // The denial needs the loaded membership, so it belongs here rather than at
  // the transport edge.
  if (!membership) {
    throw new ForbiddenError("You do not have permission to create a project.");
  }

  const project = await addProject({ organizationId, name, domain }, db);

  return {
    id: project.id,
    name: project.name,
    publicId: project.publicId,
    rawApiKey: project.rawApiKey,
  };
}
