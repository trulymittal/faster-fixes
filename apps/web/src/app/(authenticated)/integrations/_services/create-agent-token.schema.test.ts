import { describe, expect, it } from "vitest";
import { CreateAgentTokenSchema } from "./create-agent-token.schema";

describe("CreateAgentTokenSchema", () => {
  it("accepts the project and reviewer scopes", () => {
    const result = CreateAgentTokenSchema.safeParse({
      organizationId: "org_1",
      name: "Admin",
      scopes: ["projects:read", "projects:create", "reviewers:create"],
    });

    expect(result.success).toBe(true);
  });

  it("rejects an unknown scope", () => {
    const result = CreateAgentTokenSchema.safeParse({
      organizationId: "org_1",
      name: "Admin",
      scopes: ["projects:delete"],
    });

    expect(result.success).toBe(false);
  });
});
