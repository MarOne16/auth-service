import bcrypt from "bcryptjs";
import { prisma } from "../src/store.js";

async function main() {
  const email = "admin@example.com";
  const passwordHash = await bcrypt.hash("changeme123", 12);

  await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, passwordHash, role: "admin" },
  });

  console.log(`seeded admin user: ${email} / changeme123`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
