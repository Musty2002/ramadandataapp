import { describe, expect, test } from "bun:test";
import { findUserByEmail } from "./find-user-by-email.ts";

function fakeAdmin(total: number) {
  const all = Array.from({ length: total }, (_, i) => ({ id: `id-${i + 1}`, email: `user${i + 1}@example.com` }));
  return {
    auth: {
      admin: {
        listUsers: async ({ page, perPage }: { page: number; perPage: number }) => ({
          data: { users: all.slice((page - 1) * perPage, page * perPage) },
          error: null,
        }),
      },
    },
  };
}

describe("findUserByEmail", () => {
  test("finds an account beyond the first page", async () => {
    const user = await findUserByEmail(fakeAdmin(631), "User600@Example.com", 50);
    expect(user?.id).toBe("id-600");
  });

  test("returns null for an unknown email", async () => {
    expect(await findUserByEmail(fakeAdmin(120), "nobody@example.com", 50)).toBeNull();
  });

  test("reports a failed lookup instead of treating it as not found", async () => {
    const broken = {
      auth: { admin: { listUsers: async () => ({ data: null, error: { message: "boom" } }) } },
    };
    await expect(findUserByEmail(broken, "a@b.com")).rejects.toThrow("boom");
  });
});
