import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { addReviewer } from "@/app/_domains/project/_services/add-reviewer";
import { prisma } from "@workspace/db";
import type { CreateReviewerInput } from "./create-reviewer.schema";

export async function createReviewer(
  { projectId, name, userId }: CreateReviewerInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const project = await db.project.findUnique({ where: { id: projectId } });

  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  // Membership in the Project's Organization needs the loaded Project, so the
  // denial lives here rather than at the transport edge.
  const membership = await db.member.findFirst({
    where: {
      organizationId: project.organizationId,
      userId,
      role: { in: ["owner", "admin"] },
    },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  return addReviewer({ project, name }, db);
}
