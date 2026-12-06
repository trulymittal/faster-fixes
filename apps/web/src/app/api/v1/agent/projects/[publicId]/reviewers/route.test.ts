import crypto from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ADMIN_AGENT_SCOPES,
  agentApiPrisma,
  agentRequest,
  agentTokenRow,
  ALL_AGENT_SCOPES,
  PROJECT_ID,
  PROJECT_PUBLIC_ID,
  resetAgentApiDoubles,
} from "../../../_helpers/agent-api-test-doubles";

vi.mock("@workspace/db", async () => {
  const { agentApiPrisma } =
    await import("../../../_helpers/agent-api-test-doubles");
  return { prisma: agentApiPrisma };
});

const { POST } = await import("./route");

function reviewersUrl(publicId: string) {
  return `https://app.test/api/v1/agent/projects/${publicId}/reviewers`;
}

/** Next hands the handler its dynamic segments as a promise. */
function routeContext(publicId: string = PROJECT_PUBLIC_ID) {
  return { params: Promise.resolve({ publicId }) };
}

function reviewerRequest(body: unknown, publicId = PROJECT_PUBLIC_ID) {
  return agentRequest(reviewersUrl(publicId), { method: "POST", body });
}

beforeEach(() => {
  resetAgentApiDoubles();
  agentApiPrisma.agentToken.findFirst.mockResolvedValue(
    agentTokenRow(ADMIN_AGENT_SCOPES),
  );
  agentApiPrisma.project.findUnique.mockResolvedValue({
    id: PROJECT_ID,
    domain: "cdf.coop",
  });
  agentApiPrisma.reviewer.create.mockImplementation(
    async ({ data }: { data: { name: string } }) => ({
      id: "reviewer_new",
      name: data.name,
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/v1/agent/projects/:publicId/reviewers", () => {
  it("refuses a token without reviewers:create", async () => {
    agentApiPrisma.agentToken.findFirst.mockResolvedValue(
      agentTokenRow(ALL_AGENT_SCOPES),
    );

    const res = await POST(reviewerRequest({ name: "Marie" }), routeContext());

    expect(res.status).toBe(403);
    expect(agentApiPrisma.reviewer.create).not.toHaveBeenCalled();
  });

  it("reports another organization's project as not found", async () => {
    const res = await POST(
      reviewerRequest({ name: "Marie" }, "proj_other"),
      routeContext("proj_other"),
    );

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: "Project not found." });
    expect(agentApiPrisma.reviewer.create).not.toHaveBeenCalled();
  });

  it("rejects an empty name", async () => {
    const res = await POST(reviewerRequest({ name: " " }), routeContext());

    expect(res.status).toBe(422);
    expect(agentApiPrisma.reviewer.create).not.toHaveBeenCalled();
  });

  it("creates a reviewer and returns its link once", async () => {
    const res = await POST(reviewerRequest({ name: "Marie" }), routeContext());

    expect(res.status).toBe(201);
    const { reviewer } = (await res.json()) as {
      reviewer: { id: string; name: string; token: string; shareUrl: string };
    };
    expect(reviewer).toMatchObject({ id: "reviewer_new", name: "Marie" });
    expect(reviewer.shareUrl).toBe(
      `https://cdf.coop?ff_token=${reviewer.token}`,
    );
    const { data } = agentApiPrisma.reviewer.create.mock.calls[0]![0] as {
      data: { projectId: string; token: string };
    };
    expect(data.projectId).toBe(PROJECT_ID);
    expect(data.token).toBe(
      crypto.createHash("sha256").update(reviewer.token).digest("hex"),
    );
  });
});
