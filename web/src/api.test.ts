import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { api, isMfaChallenge, setAccessToken } from "./api.js";

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    json: async () => body,
  }));
  return fn as unknown as typeof fetch;
}

beforeEach(() => setAccessToken(null));
afterEach(() => vi.unstubAllGlobals());

describe("api.login", () => {
  it("returns a session when MFA is off", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch(200, { accessToken: "a", user: { id: "1", email: "e@x.com", role: "user" } }),
    );
    const r = await api.login("e@x.com", "password1");
    expect(isMfaChallenge(r)).toBe(false);
    if (!isMfaChallenge(r)) expect(r.accessToken).toBe("a");
  });

  it("returns a challenge when MFA is on", async () => {
    vi.stubGlobal("fetch", mockFetch(200, { mfaRequired: true, mfaToken: "m" }));
    const r = await api.login("e@x.com", "password1");
    expect(isMfaChallenge(r)).toBe(true);
    if (isMfaChallenge(r)) expect(r.mfaToken).toBe("m");
  });
});

describe("api error handling", () => {
  it("throws the server error code on failure", async () => {
    vi.stubGlobal("fetch", mockFetch(401, { error: "invalid_credentials" }));
    await expect(api.login("e@x.com", "password1")).rejects.toThrow("invalid_credentials");
  });

  it("resolves undefined on 204", async () => {
    vi.stubGlobal("fetch", mockFetch(204, null));
    await expect(api.logout()).resolves.toBeUndefined();
  });
});
