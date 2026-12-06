import { prisma } from "@workspace/db";
import crypto from "crypto";

/**
 * Creates a Reviewer on a Project. Callers authorize first: the dashboard
 * checks the member's role, the agent API the token's Organization.
 */
export async function addReviewer(
  { project, name }: { project: { id: string; domain: string }; name: string },
  db: typeof prisma = prisma,
) {
  const token = crypto.randomBytes(24).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

  const reviewer = await db.reviewer.create({
    data: {
      projectId: project.id,
      name,
      token: tokenHash,
    },
  });

  // Return raw token once — only the hash is persisted
  return {
    id: reviewer.id,
    name: reviewer.name,
    token,
    shareUrl: `https://${project.domain}?ff_token=${token}`,
  };
}
