
import { z } from "zod";

// === VERIFICATION TYPES ===

export const verificationResultSchema = z.object({
  email: z.string(),
  syntax_valid: z.boolean(),
  domain_exists: z.boolean(),
  mx_found: z.boolean(),
  smtp_status: z.enum(["accepted", "rejected", "unknown", "graylisted"]),
  deliverable: z.boolean(),
  catch_all: z.boolean(),
  role_based: z.boolean(),
  disposable: z.boolean(),
  score: z.number().min(0).max(100),
  status: z.enum(["valid", "risky", "invalid"]),
  details: z.object({
    smtp_response: z.string().optional(),
    mx_records: z.array(z.string()).optional(),
    error: z.string().optional(),
  }).optional(),
});

export type VerificationResult = z.infer<typeof verificationResultSchema>;

// === API CONTRACT TYPES ===

export const singleVerifySchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

export const bulkVerifySchema = z.object({
  emails: z.array(z.string()),
});

export type SingleVerifyRequest = z.infer<typeof singleVerifySchema>;
export type BulkVerifyRequest = z.infer<typeof bulkVerifySchema>;

// For bulk jobs, if we decide to do async processing later
export const jobStatusSchema = z.enum(["pending", "processing", "completed", "failed"]);
export type JobStatus = z.infer<typeof jobStatusSchema>;
