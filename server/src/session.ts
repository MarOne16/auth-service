import { type Response } from "express";
import { refreshStore, type User } from "./store.js";
import { signAccessToken, signRefreshToken, refreshTtlMs } from "./tokens.js";
import { env } from "./env.js";

export const REFRESH_COOKIE = "rt";

export function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax",
    maxAge: refreshTtlMs,
    path: "/auth",
  });
}

export async function issueSession(res: Response, user: User) {
  const record = await refreshStore.issue(user.id, refreshTtlMs);
  const refreshToken = signRefreshToken({ sub: user.id, jti: record.id });
  const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.role });
  setRefreshCookie(res, refreshToken);
  return { accessToken, user: { id: user.id, email: user.email, role: user.role } };
}
