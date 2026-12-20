import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_EMAIL ?? "demo@promptforge.dev";
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Demo User",
      settings: {
        create: {
          activeProvider: "openai",
          systemPrompt:
            "You are a concise, precise technical writing assistant. Answer directly, use bullet points when listing.",
        },
      },
    },
  });

  const folder = await prisma.promptFolder.upsert({
    where: { id: "demo-folder" },
    update: {},
    create: { id: "demo-folder", userId: user.id, name: "General" },
  });

  const existing = await prisma.prompt.findFirst({ where: { userId: user.id } });
  if (existing) return;

  await prisma.prompt.create({
    data: {
      id: "demo-prompt-1",
      userId: user.id,
      folderId: folder.id,
      name: "Code review assistant",
      description: "Review a diff for bugs, security issues and clarity.",
      category: "engineering",
      isFavorite: true,
      systemPrompt:
        "You are a senior software engineer. Review the code for correctness, security, and maintainability. Be specific and concise.",
      userPrompt: "Review this diff:\n\n{{diff}}",
      variables: { diff: "" },
      tags: JSON.stringify(["code", "review"]),
      latestVersion: 1,
    },
  });
  await prisma.promptVersion.create({
    data: {
      promptId: "demo-prompt-1",
      version: 1,
      systemPrompt: "You are a senior software engineer. Review the code for correctness, security, and maintainability. Be specific and concise.",
      userPrompt: "Review this diff:\n\n{{diff}}",
    },
  });

  await prisma.experiment.create({
    data: {
      id: "demo-experiment-1",
      userId: user.id,
      title: "Demo: code review vs simple summary",
      promptId: "demo-prompt-1",
      promptSnapshot: { name: "Code review assistant" },
      model: "gpt-4o-mini",
      systemPrompt: "You are a senior software engineer.",
      userPrompt: "Review this diff:\n\n{{diff}}",
      parameters: {},
      status: "success",
      response: "Demo response: no AI provider configured. Add API keys in Settings, then re-run this experiment.",
      durationMs: 0,
      results: {
        create: [
          {
            model: "gpt-4o-mini",
            response: "Demo response: no AI provider configured.",
            durationMs: 0,
          },
        ],
      },
    },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
export {}