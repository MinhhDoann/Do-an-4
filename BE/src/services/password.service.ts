import { randomBytes } from "node:crypto";
import { compare, hash } from "bcryptjs";

const rounds = 12;
const dummyHash = await hash(randomBytes(32).toString("hex"), rounds);

export function hashPassword(password: string): Promise<string> {
  return hash(password, rounds);
}

export async function verifyPassword(password: string, passwordHash?: string): Promise<boolean> {
  // Fake SeedDemo hashes and unsupported/corrupt hashes never authenticate.
  const validHash = passwordHash !== undefined
    && /^\$2[aby]\$(0[4-9]|1[0-4])\$[./A-Za-z0-9]{53}$/.test(passwordHash);
  const matches = await compare(password, validHash ? passwordHash : dummyHash);
  return validHash && matches;
}
