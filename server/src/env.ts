export const env = {
  port: Number(process.env.PORT ?? 4000),
  accessSecret: process.env.ACCESS_SECRET ?? "dev-access-secret-change-me",
  refreshSecret: process.env.REFRESH_SECRET ?? "dev-refresh-secret-change-me",
  accessTtl: process.env.ACCESS_TTL ?? "15m",
  mfaTtl: process.env.MFA_TTL ?? "5m",
  refreshTtlDays: Number(process.env.REFRESH_TTL_DAYS ?? 7),
  appName: process.env.APP_NAME ?? "Auth Service Demo",
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
  isProd: process.env.NODE_ENV === "production",
};
