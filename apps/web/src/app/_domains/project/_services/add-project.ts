import { prisma } from "@workspace/db";
import { generateApiKey } from "../_helpers/generate-api-key";
import { generatePublicId } from "../_helpers/generate-public-id";

/**
 * Creates a Project in an Organization. Callers authorize first: the dashboard
 * checks the member's role, the agent API the token's Organization.
 */
export async function addProject(
  {
    organizationId,
    name,
    domain,
  }: { organizationId: string; name: string; domain: string },
  db: typeof prisma = prisma,
) {
  const { raw, hash, lastFour } = generateApiKey();

  const project = await db.project.create({
    data: {
      name,
      domain,
      publicId: generatePublicId(),
      apiKeyHash: hash,
      apiKeyLastFour: lastFour,
      organizationId,
      widgetConfig: {
        create: {},
      },
    },
  });

  return {
    id: project.id,
    name: project.name,
    domain: project.domain,
    publicId: project.publicId,
    rawApiKey: raw,
  };
}
