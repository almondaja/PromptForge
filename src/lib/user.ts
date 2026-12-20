import { prisma } from "@/lib/db";

// Single-user MVP: one local user. Auth can be layered on later without
// changing the data model (everything is scoped by userId).
export async function getOrCreateUser() {
  const email = process.env.SEED_EMAIL ?? "demo@promptforge.dev";
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Demo User",
      settings: { create: {} },
    },
    include: { settings: true },
  });
}
