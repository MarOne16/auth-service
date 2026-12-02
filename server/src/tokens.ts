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

export function signAccessToken(claims: AccessClaims): string {
  const options = { expiresIn: env.accessTtl } as SignOptions;
  return jwt.sign(claims, env.accessSecret, options);
}

export function signRefreshToken(claims: RefreshClaims): string {
  const options = { expiresIn: `${env.refreshTtlDays}d` } as SignOptions;
  return jwt.sign(claims, env.refreshSecret, options);
}

export function verifyAccessToken(token: string): AccessClaims {
  return jwt.verify(token, env.accessSecret) as AccessClaims;
}

export function verifyRefreshToken(token: string): RefreshClaims {
  return jwt.verify(token, env.refreshSecret) as RefreshClaims;
}

export const refreshTtlMs = env.refreshTtlDays * 24 * 60 * 60 * 1000;
