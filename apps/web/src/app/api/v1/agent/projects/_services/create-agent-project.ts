import { addProject } from "@/app/_domains/project/_services/add-project";
import { checkResourceLimit } from "@/server/auth/subscription";
import { prisma } from "@workspace/db";

/**
 * Creates a Project in the token's Organization, under the same plan limit as
 * the dashboard. A reached limit is returned, not thrown, so the route can
 * answer with the counters.
 */
export async function createAgentProject(
  {
    organizationId,
    name,
    domain,
  }: { organizationId: string; name: string; domain: string },
  db: typeof prisma = prisma,
) {
  const limit = await checkResourceLimit(organizationId, "projects", db);
  if (!limit.allowed) {
    return {
      limitExceeded: true as const,
      current: limit.denial.metadata.current,
      limit: limit.denial.metadata.limit,
    };
  }

  const project = await addProject({ organizationId, name, domain }, db);

  return {
    limitExceeded: false as const,
    project: {
      publicId: project.publicId,
      name: project.name,
      domain: project.domain,
    },
  };
}
