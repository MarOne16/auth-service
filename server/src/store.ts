import {
  PrismaClient,
  type User as UserRow,
  type RefreshToken as RefreshRow,
} from "@prisma/client";

export type Role = "user" | "admin";

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
  mfaEnabled: boolean;
  createdAt: number;
}

export interface RefreshRecord {
  id: string;
  userId: string;
  revoked: boolean;
  expiresAt: number;
}

export interface RecoveryCodeRecord {
  id: string;
  codeHash: string;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ log: process.env.NODE_ENV === "production" ? ["error"] : ["warn", "error"] });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

function toUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.passwordHash,
    role: row.role as Role,
    mfaEnabled: row.mfaEnabled,
    createdAt: row.createdAt.getTime(),
  };
}

function toRefresh(row: RefreshRow): RefreshRecord {
  return {
    id: row.id,
    userId: row.userId,
    revoked: row.revoked,
    expiresAt: row.expiresAt.getTime(),
  };
}

export const userStore = {
  async create(email: string, passwordHash: string, role: Role = "user"): Promise<User> {
    const row = await prisma.user.create({
      data: { email: email.toLowerCase(), passwordHash, role },
    });
    return toUser(row);
  },
  async findByEmail(email: string): Promise<User | undefined> {
    const row = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    return row ? toUser(row) : undefined;
  },
  async findById(id: string): Promise<User | undefined> {
    const row = await prisma.user.findUnique({ where: { id } });
    return row ? toUser(row) : undefined;
  },
  async getTotpSecret(userId: string): Promise<string | null> {
    const row = await prisma.user.findUnique({
      where: { id: userId },
      select: { totpSecret: true },
    });
    return row?.totpSecret ?? null;
  },
  async setTotpSecret(userId: string, secret: string | null): Promise<void> {
    await prisma.user.update({ where: { id: userId }, data: { totpSecret: secret } });
  },
  async setMfaEnabled(userId: string, enabled: boolean): Promise<void> {
    await prisma.user.update({ where: { id: userId }, data: { mfaEnabled: enabled } });
  },
};

export const recoveryStore = {
  async replaceAll(userId: string, codeHashes: string[]): Promise<void> {
    await prisma.$transaction([
      prisma.recoveryCode.deleteMany({ where: { userId } }),
      prisma.recoveryCode.createMany({
        data: codeHashes.map((codeHash) => ({ userId, codeHash })),
      }),
    ]);
  },
  async listActive(userId: string): Promise<RecoveryCodeRecord[]> {
    const rows = await prisma.recoveryCode.findMany({
      where: { userId, usedAt: null },
      select: { id: true, codeHash: true },
    });
    return rows;
  },
  async markUsed(id: string): Promise<void> {
    await prisma.recoveryCode.update({ where: { id }, data: { usedAt: new Date() } });
  },
  async deleteAll(userId: string): Promise<void> {
    await prisma.recoveryCode.deleteMany({ where: { userId } });
  },
};

export const refreshStore = {
  async issue(userId: string, ttlMs: number): Promise<RefreshRecord> {
    const row = await prisma.refreshToken.create({
      data: { userId, expiresAt: new Date(Date.now() + ttlMs) },
    });
    return toRefresh(row);
  },
  async get(id: string): Promise<RefreshRecord | undefined> {
    const row = await prisma.refreshToken.findUnique({ where: { id } });
    return row ? toRefresh(row) : undefined;
  },
  async revoke(id: string): Promise<void> {
    await prisma.refreshToken.updateMany({ where: { id }, data: { revoked: true } });
  },
  async rotate(id: string, userId: string, ttlMs: number): Promise<RefreshRecord> {
    await this.revoke(id);
    return this.issue(userId, ttlMs);
  },
};
