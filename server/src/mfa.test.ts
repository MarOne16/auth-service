import { describe, it, expect } from "vitest";
import { authenticator } from "otplib";
import { signMfaToken, verifyMfaToken, verifyAccessToken, signAccessToken } from "./tokens.js";

describe("mfa tokens", () => {
  it("round-trips an mfa token and tags it", () => {
    const token = signMfaToken("u1");
    const claims = verifyMfaToken(token);
    expect(claims.sub).toBe("u1");
    expect(claims.typ).toBe("mfa");
  });

  it("rejects an mfa token where an access token is expected", () => {
    const token = signMfaToken("u1");
    expect(() => verifyAccessToken(token)).toThrow();
  });

  it("rejects an access token where an mfa token is expected", () => {
    const token = signAccessToken({ sub: "u1", email: "a@b.com", role: "user" });
    expect(() => verifyMfaToken(token)).toThrow();
  });
});

describe("totp", () => {
  it("verifies a freshly generated code", () => {
    const secret = authenticator.generateSecret();
    const code = authenticator.generate(secret);
    expect(authenticator.verify({ token: code, secret })).toBe(true);
  });

  it("rejects a wrong code", () => {
    const secret = authenticator.generateSecret();
    expect(authenticator.verify({ token: "000000", secret })).toBe(false);
  });
});
