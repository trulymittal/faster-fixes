import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ADMIN_AGENT_SCOPES,
  agentApiPrisma,
  agentRequest,
  agentTokenRow,
  ALL_AGENT_SCOPES,
  ORGANIZATION_ID,
  resetAgentApiDoubles,
} from "../_helpers/agent-api-test-doubles";

vi.mock("@workspace/db", async () => {
  const { agentApiPrisma } = await import("../_helpers/agent-api-test-doubles");
  return { prisma: agentApiPrisma };
});

const checkResourceLimitDouble =
  vi.fn<(...args: unknown[]) => Promise<unknown>>();
vi.mock("@/server/auth/subscription", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  checkResourceLimit: (...args: unknown[]) => checkResourceLimitDouble(...args),
}));

const { GET, POST } = await import("./route");

const PROJECTS_URL = "https://app.test/api/v1/agent/projects";

beforeEach(() => {
  resetAgentApiDoubles();
  agentApiPrisma.agentToken.findFirst.mockResolvedValue(
    agentTokenRow(ADMIN_AGENT_SCOPES),
  );
  checkResourceLimitDouble.mockResolvedValue({ allowed: true });
  agentApiPrisma.project.create.mockImplementation(
    async ({ data }: { data: { name: string; domain: string } }) => ({
      id: "project_new",
      name: data.name,
      domain: data.domain,
      publicId: "proj_new",
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/v1/agent/projects", () => {
  it("rejects a request without a token", async () => {
    const res = await GET(agentRequest(PROJECTS_URL, { token: null }));

    expect(res.status).toBe(401);
  });

  it("rejects a token without projects:read", async () => {
    agentApiPrisma.agentToken.findFirst.mockResolvedValue(
      agentTokenRow(ALL_AGENT_SCOPES),
    );

    const res = await GET(agentRequest(PROJECTS_URL));

    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({
      error: "Insufficient permissions",
    });
  });

  it("lists only the token organization's projects", async () => {
    agentApiPrisma.project.findMany.mockResolvedValue([
      {
        publicId: "proj_a",
        name: "CDF",
        domain: "cdf.coop",
        createdAt: new Date("2026-12-06T10:00:00.000Z"),
      },
    ]);

    const res = await GET(agentRequest(PROJECTS_URL));

    expect(res.status).toBe(200);
    expect(agentApiPrisma.project.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: ORGANIZATION_ID } }),
    );
    expect(await res.json()).toEqual({
      projects: [
        {
          publicId: "proj_a",
          name: "CDF",
          domain: "cdf.coop",
          createdAt: "2026-12-06T10:00:00.000Z",
        },
      ],
    });
  });
});

describe("POST /api/v1/agent/projects", () => {
  it("creates a project with a normalized domain", async () => {
    const res = await POST(
      agentRequest(PROJECTS_URL, {
        method: "POST",
        body: { name: "CDF", domain: "https://www.cdf.coop/about" },
      }),
    );

    expect(res.status).toBe(201);
    const { data } = agentApiPrisma.project.create.mock.calls[0]![0] as {
      data: { domain: string; organizationId: string };
    };
    expect(data.domain).toBe("cdf.coop");
    expect(data.organizationId).toBe(ORGANIZATION_ID);
    const body = await res.json();
    expect(body).toEqual({
      project: { publicId: "proj_new", name: "CDF", domain: "cdf.coop" },
    });
    expect(JSON.stringify(body)).not.toContain("rawApiKey");
  });

  it("rejects a token without projects:create", async () => {
    agentApiPrisma.agentToken.findFirst.mockResolvedValue(
      agentTokenRow(["projects:read"]),
    );

    const res = await POST(
      agentRequest(PROJECTS_URL, {
        method: "POST",
        body: { name: "CDF", domain: "cdf.coop" },
      }),
    );

    expect(res.status).toBe(403);
    expect(agentApiPrisma.project.create).not.toHaveBeenCalled();
  });

  it("rejects an empty name", async () => {
    const res = await POST(
      agentRequest(PROJECTS_URL, {
        method: "POST",
        body: { name: "  ", domain: "cdf.coop" },
      }),
    );

    expect(res.status).toBe(422);
    expect(agentApiPrisma.project.create).not.toHaveBeenCalled();
  });

  it("refuses when the plan's project limit is reached", async () => {
    checkResourceLimitDouble.mockResolvedValue({
      allowed: false,
      denial: {
        reason: "RESOURCE_LIMIT_EXCEEDED",
        metadata: { resource: "projects", current: 1, limit: 1 },
      },
    });

    const res = await POST(
      agentRequest(PROJECTS_URL, {
        method: "POST",
        body: { name: "CDF", domain: "cdf.coop" },
      }),
    );

    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({
      code: "RESOURCE_LIMIT_EXCEEDED",
      current: 1,
      limit: 1,
    });
    expect(agentApiPrisma.project.create).not.toHaveBeenCalled();
  });
});
