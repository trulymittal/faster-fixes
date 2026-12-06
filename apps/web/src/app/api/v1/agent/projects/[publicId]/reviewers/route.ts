import { domainErrorResponse } from "@/server/errors/http-response";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { agentError } from "../../../_helpers/agent-error";
import { isAuthFailure } from "../../../_helpers/is-auth-failure";
import { CreateAgentReviewerSchema } from "../../../_services/agent.schema";
import { requireAgentAuth } from "../../../_services/require-agent-auth";
import { createAgentReviewer } from "./_services/create-agent-reviewer";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ publicId: string }> },
) {
  const auth = await requireAgentAuth(
    req.headers.get("authorization"),
    "reviewers:create",
    "agent:write",
  );
  if (isAuthFailure(auth)) return auth;
  const agentToken = auth;

  const { publicId } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return agentError("Invalid JSON body", "VALIDATION_ERROR", 422);
  }

  const parsed = CreateAgentReviewerSchema.safeParse(body);
  if (!parsed.success) {
    return agentError("Validation failed", "VALIDATION_ERROR", 422);
  }

  try {
    const reviewer = await createAgentReviewer({
      organizationProjects: agentToken.organization.projects,
      publicId,
      name: parsed.data.name,
    });

    console.info(
      `[agent-api] reviewers:create tokenId=${agentToken.id} project=${publicId} reviewer=${reviewer.id}`,
    );

    return NextResponse.json({ reviewer }, { status: 201 });
  } catch (error) {
    const response = domainErrorResponse(error);
    if (!response) throw error;
    return response;
  }
}
