import { describe, it, expect } from "vitest";
import {
  signAccessToken,
  verifyAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "./tokens.js";
import { userStore, refreshStore, prisma } from "./store.js";

describe("tokens", () => {
  it("round-trips an access token", () => {
    const token = signAccessToken({ sub: "u1", email: "a@b.com", role: "user" });
    const claims = verifyAccessToken(token);
    expect(claims.sub).toBe("u1");
    expect(claims.role).toBe("user");
  });

  it("round-trips a refresh token", () => {
    const token = signRefreshToken({ sub: "u1", jti: "j1" });
    const claims = verifyRefreshToken(token);
    expect(claims.jti).toBe("j1");
  });
});

describe.skipIf(!process.env.DATABASE_URL)("stores (integration)", () => {
  it("creates and finds a user by email (case-insensitive)", async () => {
    const email = `case+${Date.now()}@test.com`;
    const user = await userStore.create(email.toUpperCase(), "hash");
    const found = await userStore.findByEmail(email.toLowerCase());
    expect(found?.id).toBe(user.id);
    await prisma.user.delete({ where: { id: user.id } });
  });

  it("rotation revokes the old refresh record", async () => {
    const user = await userStore.create(`rot+${Date.now()}@test.com`, "hash");
    const first = await refreshStore.issue(user.id, 1000);
    const next = await refreshStore.rotate(first.id, user.id, 1000);
    expect((await refreshStore.get(first.id))?.revoked).toBe(true);
    expect(next.revoked).toBe(false);
    await prisma.user.delete({ where: { id: user.id } });
  });
});
