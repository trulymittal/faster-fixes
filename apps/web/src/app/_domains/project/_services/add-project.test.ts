import { describe, expect, it, vi } from "vitest";
import { addProject } from "./add-project";

type FakeDb = NonNullable<Parameters<typeof addProject>[1]>;

function fakeDb() {
  return {
    project: {
      create: vi.fn().mockResolvedValue({
        id: "p1",
        name: "CDF",
        domain: "cdf.coop",
        publicId: "proj_x",
      }),
    },
  } as unknown as FakeDb;
}

describe("addProject", () => {
  it("creates the project with a widget config and returns the raw key once", async () => {
    const db = fakeDb();

    const result = await addProject(
      { organizationId: "org_1", name: "CDF", domain: "cdf.coop" },
      db,
    );

    const { data } = vi.mocked(db.project.create).mock.calls[0]![0] as {
      data: Record<string, unknown>;
    };
    expect(data).toMatchObject({
      organizationId: "org_1",
      name: "CDF",
      domain: "cdf.coop",
      widgetConfig: { create: {} },
    });
    expect(data.apiKeyHash).toEqual(expect.any(String));
    expect(data.apiKeyLastFour).toEqual(expect.any(String));
    expect(result).toMatchObject({
      id: "p1",
      publicId: "proj_x",
      domain: "cdf.coop",
    });
    expect(result.rawApiKey).not.toBe("");
    expect(result.rawApiKey).not.toBe(data.apiKeyHash);
  });
});
