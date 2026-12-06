import crypto from "crypto";
import { describe, expect, it, vi } from "vitest";
import { addReviewer } from "./add-reviewer";

type FakeDb = NonNullable<Parameters<typeof addReviewer>[1]>;

function fakeDb() {
  return {
    reviewer: {
      create: vi
        .fn()
        .mockImplementation(({ data }: { data: { name: string } }) =>
          Promise.resolve({ id: "reviewer_1", name: data.name }),
        ),
    },
  } as unknown as FakeDb;
}

describe("addReviewer", () => {
  it("persists only the hash of the token it returns", async () => {
    const db = fakeDb();

    const result = await addReviewer(
      { project: { id: "project_1", domain: "cdf.coop" }, name: "Marie" },
      db,
    );

    const { data } = vi.mocked(db.reviewer.create).mock.calls[0]![0] as {
      data: { projectId: string; name: string; token: string };
    };
    expect(data.projectId).toBe("project_1");
    expect(data.token).toBe(
      crypto.createHash("sha256").update(result.token).digest("hex"),
    );
    expect(result.shareUrl).toBe(`https://cdf.coop?ff_token=${result.token}`);
    expect(result).toMatchObject({ id: "reviewer_1", name: "Marie" });
  });
});
