import { randomUUID } from "node:crypto";

export type Role = "user" | "admin";

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: number;
}

export interface RefreshRecord {
  id: string;
  userId: string;
  revoked: boolean;
  expiresAt: number;
}

const users = new Map<string, User>();
const usersByEmail = new Map<string, string>();
const refreshTokens = new Map<string, RefreshRecord>();

export const userStore = {
  create(email: string, passwordHash: string, role: Role = "user"): User {
    const user: User = {
      id: randomUUID(),
      email,
      passwordHash,
      role,
      createdAt: Date.now(),
    };
    users.set(user.id, user);
    usersByEmail.set(email.toLowerCase(), user.id);
    return user;
  },
  findByEmail(email: string): User | undefined {
    const id = usersByEmail.get(email.toLowerCase());
    return id ? users.get(id) : undefined;
  },
  findById(id: string): User | undefined {
    return users.get(id);
  },
};

export const refreshStore = {
  issue(userId: string, ttlMs: number): RefreshRecord {
    const record: RefreshRecord = {
      id: randomUUID(),
      userId,
      revoked: false,
      expiresAt: Date.now() + ttlMs,
    };
    refreshTokens.set(record.id, record);
    return record;
  },
  get(id: string): RefreshRecord | undefined {
    return refreshTokens.get(id);
  },
  revoke(id: string): void {
    const record = refreshTokens.get(id);
    if (record) record.revoked = true;
  },
  rotate(id: string, userId: string, ttlMs: number): RefreshRecord {
    this.revoke(id);
    return this.issue(userId, ttlMs);
  },
};
