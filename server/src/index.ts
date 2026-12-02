import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./env.js";
import { authRouter } from "./auth.js";
import { requireAuth, requireRole } from "./middleware.js";

const app = express();

app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: env.webOrigin, credentials: true }));

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/auth", authRouter);

app.get("/admin/ping", requireAuth, requireRole("admin"), (_req, res) => {
  res.json({ ok: true, scope: "admin" });
});

app.listen(env.port, () => {
  console.log(`auth-service listening on http://localhost:${env.port}`);
});
