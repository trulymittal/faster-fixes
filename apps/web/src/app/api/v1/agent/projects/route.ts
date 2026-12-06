import { domainErrorResponse } from "@/server/errors/http-response";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { agentError } from "../_helpers/agent-error";
import { isAuthFailure } from "../_helpers/is-auth-failure";
import { CreateAgentProjectSchema } from "../_services/agent.schema";
import { requireAgentAuth } from "../_services/require-agent-auth";
import { createAgentProject } from "./_services/create-agent-project";
import { listAgentProjects } from "./_services/list-agent-projects";

export async function GET(req: NextRequest) {
  const auth = await requireAgentAuth(
    req.headers.get("authorization"),
    "projects:read",
    "agent:read",
  );
  if (isAuthFailure(auth)) return auth;

  const projects = await listAgentProjects({
    organizationId: auth.organization.id,
  });

  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const auth = await requireAgentAuth(
    req.headers.get("authorization"),
    "projects:create",
    "agent:write",
  );
  if (isAuthFailure(auth)) return auth;
  const agentToken = auth;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return agentError("Invalid JSON body", "VALIDATION_ERROR", 422);
  }

  const parsed = CreateAgentProjectSchema.safeParse(body);
  if (!parsed.success) {
    return agentError("Validation failed", "VALIDATION_ERROR", 422);
  }

  try {
    const result = await createAgentProject({
      organizationId: agentToken.organization.id,
      name: parsed.data.name,
      domain: parsed.data.domain,
    });

    if (result.limitExceeded) {
      return agentError(
        "Project limit reached for this plan.",
        "RESOURCE_LIMIT_EXCEEDED",
        403,
        { extra: { current: result.current, limit: result.limit } },
      );
    }

    console.info(
      `[agent-api] projects:create tokenId=${agentToken.id} project=${result.project.publicId}`,
    );

    return NextResponse.json({ project: result.project }, { status: 201 });
  } catch (error) {
    const response = domainErrorResponse(error);
    if (!response) throw error;
    return response;
  }
}
