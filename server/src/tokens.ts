import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "./env.js";
import type { Role } from "./store.js";

export interface AccessClaims {
  sub: string;
  email: string;
  role: Role;
}

export interface RefreshClaims {
  sub: string;
  jti: string;
}

export interface MfaClaims {
  sub: string;
  typ: "mfa";
}

export function signAccessToken(claims: AccessClaims): string {
  const options = { expiresIn: env.accessTtl } as SignOptions;
  return jwt.sign(claims, env.accessSecret, options);
}

export function signRefreshToken(claims: RefreshClaims): string {
  const options = { expiresIn: `${env.refreshTtlDays}d` } as SignOptions;
  return jwt.sign(claims, env.refreshSecret, options);
}

export function signMfaToken(sub: string): string {
  const options = { expiresIn: env.mfaTtl } as SignOptions;
  return jwt.sign({ sub, typ: "mfa" }, env.accessSecret, options);
}

export function verifyMfaToken(token: string): MfaClaims {
  const claims = jwt.verify(token, env.accessSecret) as MfaClaims;
  if (claims.typ !== "mfa") throw new Error("not_an_mfa_token");
  return claims;
}

export function verifyAccessToken(token: string): AccessClaims {
  const claims = jwt.verify(token, env.accessSecret) as AccessClaims & { typ?: string };
  if (claims.typ === "mfa") throw new Error("mfa_token_not_accepted");
  return claims;
}

export function verifyRefreshToken(token: string): RefreshClaims {
  return jwt.verify(token, env.refreshSecret) as RefreshClaims;
}

export const refreshTtlMs = env.refreshTtlDays * 24 * 60 * 60 * 1000;
