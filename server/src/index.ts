import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./env.js";
import { authRouter } from "./auth.js";
import { mfaRouter } from "./mfa.js";
import { requireAuth, requireRole } from "./middleware.js";
import { prisma } from "./store.js";

const app = express();

app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: env.webOrigin, credentials: true }));

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/auth", authRouter);
app.use("/auth/mfa", mfaRouter);

app.get("/admin/ping", requireAuth, requireRole("admin"), (_req, res) => {
  res.json({ ok: true, scope: "admin" });
});

const server = app.listen(env.port, () => {
  console.log(`auth-service listening on http://localhost:${env.port}`);
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
