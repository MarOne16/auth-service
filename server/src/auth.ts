import { Router, type Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { userStore, refreshStore } from "./store.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  refreshTtlMs,
} from "./tokens.js";
import { env } from "./env.js";
import { requireAuth } from "./middleware.js";

const credentials = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(200),
});

const REFRESH_COOKIE = "rt";

function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax",
    maxAge: refreshTtlMs,
    path: "/auth",
  });
}

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  const parsed = credentials.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const { email, password } = parsed.data;
  if (await userStore.findByEmail(email)) {
    return res.status(409).json({ error: "email_taken" });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await userStore.create(email, passwordHash);
  return res.status(201).json({ id: user.id, email: user.email });
});

authRouter.post("/login", async (req, res) => {
  const parsed = credentials.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const { email, password } = parsed.data;
  const user = await userStore.findByEmail(email);
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!user || !ok) {
    return res.status(401).json({ error: "invalid_credentials" });
  }

  const record = await refreshStore.issue(user.id, refreshTtlMs);
  const refreshToken = signRefreshToken({ sub: user.id, jti: record.id });
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  setRefreshCookie(res, refreshToken);
  return res.json({ accessToken, user: { id: user.id, email: user.email, role: user.role } });
});

authRouter.post("/refresh", async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) return res.status(401).json({ error: "missing_refresh" });

  let claims;
  try {
    claims = verifyRefreshToken(token);
  } catch {
    return res.status(401).json({ error: "invalid_refresh" });
  }

  const record = await refreshStore.get(claims.jti);
  if (!record || record.revoked || record.expiresAt < Date.now()) {
    return res.status(401).json({ error: "refresh_revoked" });
  }

  const user = await userStore.findById(claims.sub);
  if (!user) return res.status(401).json({ error: "unknown_user" });

  const rotated = await refreshStore.rotate(record.id, user.id, refreshTtlMs);
  const refreshToken = signRefreshToken({ sub: user.id, jti: rotated.id });
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  setRefreshCookie(res, refreshToken);
  return res.json({ accessToken });
});

authRouter.post("/logout", async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (token) {
    try {
      const claims = verifyRefreshToken(token);
      await refreshStore.revoke(claims.jti);
    } catch {
      void 0;
    }
  }
  res.clearCookie(REFRESH_COOKIE, { path: "/auth" });
  return res.status(204).end();
});

authRouter.get("/me", requireAuth, (req, res) => {
  return res.json({ user: req.user });
});
