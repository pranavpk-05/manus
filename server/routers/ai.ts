import { TRPCError } from "@trpc/server";
import { createHash } from "crypto";
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { allowRequest, clientKey } from "../ai/rateLimit";
import {
  explainConcept,
  lessonFromImagePage,
  lessonFromObject,
  lessonFromText,
  lessonFromTopic,
  recognizeImage,
  respondTo,
  sceneFromImage,
  simplifyMessage,
  suggestMessages,
  suggestRepair,
  translateConcept,
  type Lang,
} from "../ai/service";

const LangSchema = z.enum(["en", "ml", "hi"]);
const LabelSchema = z.string().trim().min(1).max(120);
const DATA_URL = /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/;

const recognizeCache = new Map<string, unknown>();
const CACHE_LIMIT = 40;

function guard(ctx: { req: { ip?: string } }, scope: string, limit: number) {
  if (!allowRequest(clientKey(ctx.req.ip, scope), limit, 60_000)) {
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Please wait a moment before trying again." });
  }
}

function trimDataUrl(dataUrl: string): string | null {
  if (!DATA_URL.test(dataUrl)) return null;
  if (dataUrl.length > 6_000_000) return null;
  return dataUrl;
}

export const aiRouter = router({
  status: publicProcedure.query(() => ({ ok: true, mode: "server" })),

  recognize: publicProcedure
    .input(
      z.object({
        image: z.string().max(6_000_000),
        lang: LangSchema,
        context: z.string().max(300).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "recognize", 12);
      const image = trimDataUrl(input.image);
      if (!image) throw new TRPCError({ code: "BAD_REQUEST", message: "The photo could not be read. Please try another picture." });
      const key = createHash("sha256").update(image.slice(0, 4000) + image.length).digest("hex");
      const cached = recognizeCache.get(key);
      if (cached) return cached as Awaited<ReturnType<typeof recognizeImage>>;
      const result = await recognizeImage(image, input.lang as Lang, input.context);
      if (!result) throw new TRPCError({ code: "BAD_GATEWAY", message: "I could not understand this photo. You can still use the picture board." });
      if (recognizeCache.size >= CACHE_LIMIT) {
        const oldest = recognizeCache.keys().next().value;
        if (oldest) recognizeCache.delete(oldest);
      }
      recognizeCache.set(key, result);
      return result;
    }),

  respond: publicProcedure
    .input(
      z.object({
        transcript: z.string().trim().min(1).max(1200),
        lang: LangSchema,
        knownWords: z.array(z.string().max(40)).max(60).default([]),
        history: z.string().max(2000).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "respond", 15);
      const result = await respondTo(input.transcript, input.lang as Lang, input.knownWords, input.history);
      if (!result) throw new TRPCError({ code: "BAD_GATEWAY", message: "I could not prepare answer choices for that. You can answer with the picture board." });
      return result;
    }),

  repair: publicProcedure
    .input(z.object({ sentMessage: z.string().max(400), partnerReply: z.string().trim().min(1).max(600), lang: LangSchema }))
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "repair", 12);
      const result = await suggestRepair(input.sentMessage, input.partnerReply, input.lang as Lang);
      if (!result) throw new TRPCError({ code: "BAD_GATEWAY", message: "Clarification ideas are unavailable right now." });
      return result;
    }),

  simplify: publicProcedure
    .input(z.object({ text: z.string().trim().min(8).max(1200), lang: LangSchema }))
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "simplify", 12);
      const result = await simplifyMessage(input.text, input.lang as Lang);
      if (!result) throw new TRPCError({ code: "BAD_GATEWAY", message: "I could not make this message simpler right now. You can still read the original." });
      return result;
    }),

  suggest: publicProcedure
    .input(z.object({ selected: z.array(LabelSchema).min(1).max(12), lang: LangSchema, context: z.string().max(300).optional() }))
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "suggest", 20);
      const options = await suggestMessages(input.selected, input.lang as Lang, input.context);
      if (!options) throw new TRPCError({ code: "BAD_GATEWAY", message: "Suggestions are unavailable right now." });
      return { options };
    }),

  lessonFromObject: publicProcedure
    .input(z.object({ objectEn: LabelSchema, lang: LangSchema }))
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "lesson", 8);
      const lesson = await lessonFromObject(input.objectEn, input.lang as Lang);
      if (!lesson) throw new TRPCError({ code: "BAD_GATEWAY", message: "I could not build a lesson about this. Please try again." });
      return lesson;
    }),

  lessonFromText: publicProcedure
    .input(z.object({ text: z.string().trim().min(40).max(12_000), lang: LangSchema, title: z.string().max(120).optional() }))
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "lesson", 8);
      const lesson = await lessonFromText(input.text, input.lang as Lang, input.title);
      if (!lesson) throw new TRPCError({ code: "BAD_GATEWAY", message: "I could not build a lesson from this material. Please try again." });
      return lesson;
    }),

  lessonFromImagePage: publicProcedure
    .input(z.object({ image: z.string().max(6_000_000), lang: LangSchema }))
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "lesson", 8);
      const image = trimDataUrl(input.image);
      if (!image) throw new TRPCError({ code: "BAD_REQUEST", message: "The page photo could not be read." });
      const lesson = await lessonFromImagePage(image, input.lang as Lang);
      if (!lesson) throw new TRPCError({ code: "BAD_GATEWAY", message: "I could not read this page. Please try a clearer photo." });
      return lesson;
    }),

  lessonFromTopic: publicProcedure
    .input(z.object({ topic: z.string().trim().min(3).max(300), lang: LangSchema }))
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "lesson", 8);
      const lesson = await lessonFromTopic(input.topic, input.lang as Lang);
      if (!lesson) throw new TRPCError({ code: "BAD_GATEWAY", message: "I could not build this lesson. Please try again." });
      return lesson;
    }),

  translateConcept: publicProcedure
    .input(z.object({ labelEn: LabelSchema, lang: LangSchema }))
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "translate", 15);
      const result = await translateConcept(input.labelEn, input.lang as Lang);
      if (!result) throw new TRPCError({ code: "BAD_GATEWAY", message: "I could not prepare the labels for this word." });
      return result;
    }),

  scene: publicProcedure
    .input(z.object({ image: z.string().max(6_000_000), lang: LangSchema }))
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "scene", 8);
      const image = trimDataUrl(input.image);
      if (!image) throw new TRPCError({ code: "BAD_REQUEST", message: "The photo could not be read. Please try another picture." });
      const result = await sceneFromImage(image, input.lang as Lang);
      if (!result) throw new TRPCError({ code: "BAD_GATEWAY", message: "I could not find objects in this photo. You can add them by hand." });
      return result;
    }),

  explain: publicProcedure
    .input(
      z.object({
        term: z.string().trim().min(1).max(120),
        lang: LangSchema,
        style: z.enum(["visual", "audio"]),
        previous: z.string().max(600).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      guard(ctx, "explain", 15);
      const result = await explainConcept(input.term, input.lang as Lang, input.style, input.previous);
      if (!result) throw new TRPCError({ code: "BAD_GATEWAY", message: "I could not think of another explanation right now." });
      return result;
    }),
});
