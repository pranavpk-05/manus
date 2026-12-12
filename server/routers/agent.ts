import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { allowRequest, clientKey } from "../ai/rateLimit";
import { agentBudget, AgentError, cancelAgentJob, getJob, startAgentJob } from "../agents/runner";
import { agentConfigured, agentProfile, listUsage } from "../agents/manusClient";
import { lessonPrompt, packPrompt, shortcutsPrompt } from "../agents/prompts";
import {
  LESSON_JSON_SCHEMA,
  LessonAgentSchema,
  normalizeLesson,
  normalizePack,
  normalizeShortcuts,
  PACK_JSON_SCHEMA,
  PackAgentSchema,
  SHORTCUTS_JSON_SCHEMA,
  ShortcutsAgentSchema,
} from "../agents/schemas";

const LangSchema = z.enum(["en", "ml", "hi"]);
const Label = z.string().trim().min(1).max(60);

const FocusSchema = z.object({
  key: z.string().max(120),
  label: Label,
  status: z.enum(["saved", "practised", "demonstrated", "due"]),
  attempts: z.number().int().min(0).max(999),
  correct: z.number().int().min(0).max(999),
});

function guard(ctx: { req: { ip?: string } }, scope: string, limit: number) {
  if (!allowRequest(clientKey(ctx.req.ip, scope), limit, 60_000)) {
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Please wait a moment before starting another agent task." });
  }
}

function toTRPC(error: unknown): never {
  if (error instanceof AgentError) {
    if (error.code === "not_configured") throw new TRPCError({ code: "PRECONDITION_FAILED", message: error.message });
    if (error.code === "daily_limit") throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: error.message });
  }
  throw new TRPCError({ code: "BAD_GATEWAY", message: error instanceof Error ? error.message : "The agent task could not start." });
}

export const agentRouter = router({
  status: publicProcedure.query(() => ({
    enabled: process.env.MANUS_AGENT_ENABLED !== "false",
    profile: agentProfile(),
    api: "Manus API v2",
    ...agentBudget(),
  })),

  usage: publicProcedure.query(async () => {
    if (!agentConfigured()) return { ok: false, records: [], error: "not_configured" };
    try {
      const records = await listUsage(20);
      return { ok: true, records: records.map(r => ({ credits: r.credits ?? r.credit_amount ?? null, createdAt: r.created_at ?? null })) };
    } catch (error) {
      return { ok: false, records: [], error: error instanceof Error ? error.message : "usage unavailable" };
    }
  }),

  job: publicProcedure.input(z.object({ id: z.string().max(60) })).query(({ input }) => {
    const job = getJob(input.id);
    if (!job) throw new TRPCError({ code: "NOT_FOUND", message: "This agent task is no longer available." });
    return job;
  }),

  cancel: publicProcedure.input(z.object({ id: z.string().max(60) })).mutation(async ({ input }) => {
    const job = await cancelAgentJob(input.id);
    if (!job) throw new TRPCError({ code: "NOT_FOUND", message: "This agent task is no longer available." });
    return job;
  }),

  lesson: publicProcedure
    .input(
      z.object({
        lang: LangSchema,
        interfaceLang: LangSchema,
        focus: z.array(FocusSchema).max(8),
        savedVocabulary: z.array(Label).max(12),
      })
    )
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "agent", 3);
      if (process.env.MANUS_AGENT_ENABLED === "false") {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Agent tasks are turned off on this server." });
      }
      try {
        return await startAgentJob({
          kind: "lesson",
          content: lessonPrompt(input),
          schema: LESSON_JSON_SCHEMA,
          locale: input.lang,
          cachePayload: input,
          parse: value => normalizeLesson(LessonAgentSchema.parse(value)),
        });
      } catch (error) {
        toTRPC(error);
      }
    }),

  pack: publicProcedure
    .input(
      z.object({
        situation: z.enum(["hospital", "shopping", "restaurant", "travel", "classroom", "social"]),
        situationNote: z.string().trim().max(160).optional(),
        lang: LangSchema,
        personalWords: z.array(Label).max(16),
      })
    )
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "agent", 3);
      if (process.env.MANUS_AGENT_ENABLED === "false") {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Agent tasks are turned off on this server." });
      }
      try {
        return await startAgentJob({
          kind: "pack",
          content: packPrompt(input),
          schema: PACK_JSON_SCHEMA,
          locale: input.lang,
          cachePayload: input,
          parse: value => normalizePack(PackAgentSchema.parse(value)),
        });
      } catch (error) {
        toTRPC(error);
      }
    }),

  shortcuts: publicProcedure
    .input(
      z.object({
        lang: LangSchema,
        sequences: z.array(z.object({ labels: z.array(Label).min(2).max(6), count: z.number().int().min(1).max(999) })).max(12),
        frequent: z.array(z.object({ label: Label, count: z.number().int().min(1).max(999) })).max(12),
      })
    )
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "agent", 3);
      if (process.env.MANUS_AGENT_ENABLED === "false") {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Agent tasks are turned off on this server." });
      }
      try {
        return await startAgentJob({
          kind: "shortcuts",
          content: shortcutsPrompt(input),
          schema: SHORTCUTS_JSON_SCHEMA,
          locale: input.lang,
          cachePayload: input,
          parse: value => normalizeShortcuts(ShortcutsAgentSchema.parse(value)),
        });
      } catch (error) {
        toTRPC(error);
      }
    }),
});
