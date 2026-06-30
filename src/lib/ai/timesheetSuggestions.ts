import { z } from "zod";
import {
  azureDeploymentName,
  getAzureOpenAIClient,
  isAzureOpenAIConfigured,
} from "./azureOpenAI";

// ─────────────────────────────────────────────────────────────────────────────
// Types
//
// This service is responsible for ONE thing only: turning a set of pre-computed
// timesheet "slots" (project + activity + day) into natural-language work
// descriptions. It deliberately does NOT decide hours, billability, or which
// projects to log against — those are business rules owned by the server action.
// The LLM proposes prose; the application remains the source of truth.
// ─────────────────────────────────────────────────────────────────────────────

export interface DescriptionSlot {
  /** Stable identifier the caller uses to map a description back to an entry. */
  slotId: string;
  /** e.g. "Monday" — gives the model lightweight temporal context. */
  weekday: string;
  projectName: string;
  activityName: string;
  /** "BILLABLE" | "NON_BILLABLE" — purely informational for tone. */
  billingType: string;
}

export interface DescriptionContext {
  employeeName: string;
  /** A sample of the employee's real recent descriptions, to mirror their voice. */
  recentDescriptions: {
    projectName: string;
    activityName: string;
    description: string;
  }[];
}

/** Map of slotId → generated description. */
export type SuggestedDescriptions = Record<string, string>;

// ─────────────────────────────────────────────────────────────────────────────
// LLM response contract (validated with Zod — never trust model output)
// ─────────────────────────────────────────────────────────────────────────────

const LlmDescriptionSchema = z.object({
  descriptions: z.array(
    z.object({
      slotId: z.string().min(1),
      description: z.string().min(1).max(280),
    })
  ),
});

const MAX_DESCRIPTION_LENGTH = 280;

/**
 * Deterministic fallback used when AI is not configured or the call fails.
 * Produces a clean, professional placeholder so the feature degrades instead of
 * breaking.
 */
export function buildFallbackDescriptions(
  slots: DescriptionSlot[]
): SuggestedDescriptions {
  const result: SuggestedDescriptions = {};
  for (const slot of slots) {
    result[slot.slotId] = `${slot.activityName} on ${slot.projectName}`;
  }
  return result;
}

function buildSystemPrompt(): string {
  return [
    "You are an assistant that drafts concise weekly timesheet descriptions for an enterprise workforce.",
    "Write one short, professional, first-person-implied description for each work slot provided.",
    "Rules:",
    "- 4 to 16 words. No fluff, no marketing language.",
    "- Describe plausible engineering/delivery work for the given project and activity.",
    "- Vary the wording across days; do not repeat the same sentence.",
    "- Never invent client names, ticket numbers, or dates.",
    "- Mirror the tone of the employee's recent descriptions when provided.",
    "Respond ONLY with JSON matching: { \"descriptions\": [{ \"slotId\": string, \"description\": string }] }.",
    "Return exactly one item per input slot, preserving slotId values.",
  ].join("\n");
}

function buildUserPrompt(
  slots: DescriptionSlot[],
  context: DescriptionContext
): string {
  const payload = {
    employeeName: context.employeeName,
    recentDescriptions: context.recentDescriptions.slice(0, 12),
    slots: slots.map((s) => ({
      slotId: s.slotId,
      weekday: s.weekday,
      project: s.projectName,
      activity: s.activityName,
      billingType: s.billingType,
    })),
  };
  return JSON.stringify(payload);
}

/**
 * Generate a description per slot via Azure OpenAI.
 *
 * Always resolves — on any failure (unconfigured, network, malformed output)
 * it returns deterministic fallback descriptions so callers never need a
 * try/catch. The result is guaranteed to contain an entry for every input slot.
 */
export async function generateEntryDescriptions(
  slots: DescriptionSlot[],
  context: DescriptionContext
): Promise<SuggestedDescriptions> {
  if (slots.length === 0) return {};

  const fallback = buildFallbackDescriptions(slots);

  if (!isAzureOpenAIConfigured()) {
    return fallback;
  }

  try {
    const client = getAzureOpenAIClient();

    const completion = await client.chat.completions.create({
      model: azureDeploymentName,
      temperature: 0.7,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: buildSystemPrompt() },
        { role: "user", content: buildUserPrompt(slots, context) },
      ],
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return fallback;

    const parsed = LlmDescriptionSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return fallback;

    // Start from the fallback so any slot the model omitted is still covered.
    const merged: SuggestedDescriptions = { ...fallback };
    const allowedSlotIds = new Set(slots.map((s) => s.slotId));

    for (const item of parsed.data.descriptions) {
      if (!allowedSlotIds.has(item.slotId)) continue;
      merged[item.slotId] = item.description.slice(0, MAX_DESCRIPTION_LENGTH).trim();
    }

    return merged;
  } catch (error) {
    console.error("generateEntryDescriptions error:", error);
    return fallback;
  }
}
