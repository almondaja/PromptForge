import { prisma } from "@/lib/db";
import { getOrCreateUser } from "@/lib/user";

export type RunInput = {
  title: string;
  promptId?: string | null;
  providerId: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  parameters: Record<string, unknown>;
};

export async function createExperiment(input: RunInput) {
  const user = await getOrCreateUser();
  // Strip undefined values: Prisma Json fields reject them.
  const parameters = JSON.parse(JSON.stringify(input.parameters)) as object;
  return prisma.experiment.create({
    data: {
      userId: user.id,
      title: input.title,
      promptId: input.promptId ?? null,
      promptSnapshot: {
        systemPrompt: input.systemPrompt,
        userPrompt: input.userPrompt,
        model: input.model,
        providerId: input.providerId,
        parameters,
      },
      providerId: input.providerId,
      model: input.model,
      systemPrompt: input.systemPrompt,
      userPrompt: input.userPrompt,
      parameters,
      status: "running",
    },
  });
}

export async function finishExperiment(
  id: string,
  data: {
    status: "success" | "error";
    response?: string;
    error?: string;
    inputTokens?: number;
    outputTokens?: number;
    durationMs: number;
  }
) {
  return prisma.experiment.update({ where: { id }, data });
}
