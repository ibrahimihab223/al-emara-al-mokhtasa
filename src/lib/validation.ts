import { z } from "zod";

const phoneRegex = /^\+?[\d\s\-()]{8,20}$/;
const phoneSchema = z
  .string()
  .trim()
  .regex(phoneRegex, "invalid_phone")
  .refine((value) => value.replace(/\D/g, "").length >= 8 && value.replace(/\D/g, "").length <= 15, "invalid_phone");

const emptyToUndefined = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? undefined : value), schema.optional());

const checkboxSchema = z.preprocess(
  (value) => value === true || value === "true" || value === "1" || value === "on" || value === 1,
  z.boolean(),
);

export const quoteSchema = z.object({
  sector: z.enum(["metal", "advertising"]),
  service: z.string().trim().min(1).max(160),
  description: z.string().trim().min(10).max(4000),
  finish: z.string().trim().max(100).optional().default(""),
  usage: z.string().trim().max(60).optional().default(""),
  dimensions: z.string().trim().max(240).optional().default(""),
  quantity: z.string().trim().max(240).optional().default(""),
  city: z.string().trim().max(120).optional().default(""),
  timeline: z.string().trim().max(120).optional().default(""),
  budget: z.string().trim().max(120).optional().default(""),
  name: z.string().trim().min(2).max(140),
  company: z.string().trim().max(180).optional().default(""),
  phone: phoneSchema,
  email: emptyToUndefined(z.email()),
  preferred_contact: z.enum(["phone", "whatsapp", "email"]).optional().default("phone"),
  marketing_consent: checkboxSchema.optional().default(false),
  website: z.string().max(0).optional().default(""), // honeypot
});

export type QuotePayload = z.infer<typeof quoteSchema>;

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(140),
  phone: phoneSchema,
  email: emptyToUndefined(z.email()),
  subject: z.string().trim().max(200).optional().default(""),
  message: z.string().trim().min(10).max(4000),
  marketing_consent: checkboxSchema.optional().default(false),
  website: z.string().max(0).optional().default(""), // honeypot
});

export type ContactPayload = z.infer<typeof contactSchema>;

export const dsrSchema = z.object({
  request_type: z.enum(["access", "copy", "correct", "delete", "withdraw_consent", "object", "other"]),
  name: z.string().trim().min(2).max(140),
  contact: z.string().trim().min(5).max(160),
  details: z.string().trim().min(10).max(3000),
  website: z.string().max(0).optional().default(""), // honeypot
});

export const ALLOWED_UPLOAD_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8MB
export const MAX_JSON_BYTES = 64 * 1024; // 64KB
