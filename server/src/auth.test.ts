import { describe, it, expect } from "vitest";
import {
  signAccessToken,
  verifyAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "./tokens.js";
import { userStore, refreshStore } from "./store.js";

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

describe("stores", () => {
  it("creates and finds a user by email", () => {
    const user = userStore.create("Case@Test.com", "hash");
    expect(userStore.findByEmail("case@test.com")?.id).toBe(user.id);
  });

  it("rotation revokes the old refresh record", () => {
    const first = refreshStore.issue("u1", 1000);
    const next = refreshStore.rotate(first.id, "u1", 1000);
    expect(refreshStore.get(first.id)?.revoked).toBe(true);
    expect(next.revoked).toBe(false);
  });
});
