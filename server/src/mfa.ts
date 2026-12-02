import { Router } from "express";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { z } from "zod";
import { userStore, recoveryStore } from "./store.js";
import { verifyMfaToken } from "./tokens.js";
import { requireAuth } from "./middleware.js";
import { issueSession } from "./session.js";
import { env } from "./env.js";

authenticator.options = { window: 1 };

const RECOVERY_CODE_COUNT = 8;

const codeInput = z.object({ code: z.string().min(6).max(32) });
const verifyInput = z.object({
  mfaToken: z.string().min(1),
  code: z.string().min(6).max(32),
});

function generateRecoveryCodes(): string[] {
  return Array.from({ length: RECOVERY_CODE_COUNT }, () => {
    const raw = randomBytes(5).toString("hex");
    return `${raw.slice(0, 5)}-${raw.slice(5, 10)}`;
  });
}

async function consumeRecoveryCode(userId: string, code: string): Promise<boolean> {
  const active = await recoveryStore.listActive(userId);
  for (const record of active) {
    if (await bcrypt.compare(code, record.codeHash)) {
      await recoveryStore.markUsed(record.id);
      return true;
    }
  }
  return false;
}

async function checkSecondFactor(userId: string, secret: string | null, code: string) {
  if (secret && authenticator.verify({ token: code, secret })) return true;
  return consumeRecoveryCode(userId, code);
}

export const mfaRouter = Router();

mfaRouter.get("/status", requireAuth, async (req, res) => {
  const user = await userStore.findById(req.user!.sub);
  if (!user) return res.status(401).json({ error: "unknown_user" });
  return res.json({ mfaEnabled: user.mfaEnabled });
});

mfaRouter.post("/setup", requireAuth, async (req, res) => {
  const user = await userStore.findById(req.user!.sub);
  if (!user) return res.status(401).json({ error: "unknown_user" });
  if (user.mfaEnabled) return res.status(409).json({ error: "mfa_already_enabled" });

  const secret = authenticator.generateSecret();
  await userStore.setTotpSecret(user.id, secret);

  const otpauth = authenticator.keyuri(user.email, env.appName, secret);
  const qrDataUrl = await QRCode.toDataURL(otpauth);
  return res.json({ otpauth, qrDataUrl });
});

mfaRouter.post("/enable", requireAuth, async (req, res) => {
  const parsed = codeInput.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const user = await userStore.findById(req.user!.sub);
  if (!user) return res.status(401).json({ error: "unknown_user" });
  if (user.mfaEnabled) return res.status(409).json({ error: "mfa_already_enabled" });

  const secret = await userStore.getTotpSecret(user.id);
  if (!secret) return res.status(400).json({ error: "mfa_not_set_up" });
  if (!authenticator.verify({ token: parsed.data.code, secret })) {
    return res.status(401).json({ error: "invalid_code" });
  }

  const recoveryCodes = generateRecoveryCodes();
  const hashes = await Promise.all(recoveryCodes.map((c) => bcrypt.hash(c, 10)));
  await recoveryStore.replaceAll(user.id, hashes);
  await userStore.setMfaEnabled(user.id, true);

  return res.json({ enabled: true, recoveryCodes });
});

mfaRouter.post("/disable", requireAuth, async (req, res) => {
  const parsed = codeInput.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const user = await userStore.findById(req.user!.sub);
  if (!user) return res.status(401).json({ error: "unknown_user" });
  if (!user.mfaEnabled) return res.status(409).json({ error: "mfa_not_enabled" });

  const secret = await userStore.getTotpSecret(user.id);
  if (!(await checkSecondFactor(user.id, secret, parsed.data.code))) {
    return res.status(401).json({ error: "invalid_code" });
  }

  await userStore.setMfaEnabled(user.id, false);
  await userStore.setTotpSecret(user.id, null);
  await recoveryStore.deleteAll(user.id);
  return res.status(204).end();
});

mfaRouter.post("/verify", async (req, res) => {
  const parsed = verifyInput.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  let sub: string;
  try {
    sub = verifyMfaToken(parsed.data.mfaToken).sub;
  } catch {
    return res.status(401).json({ error: "invalid_mfa_token" });
  }

  const user = await userStore.findById(sub);
  if (!user || !user.mfaEnabled) return res.status(401).json({ error: "mfa_not_enabled" });

  const secret = await userStore.getTotpSecret(user.id);
  if (!(await checkSecondFactor(user.id, secret, parsed.data.code))) {
    return res.status(401).json({ error: "invalid_code" });
  }

  return res.json(await issueSession(res, user));
});
