
import { z } from 'zod';
import { verificationResultSchema, singleVerifySchema, bulkVerifySchema } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  verify: {
    single: {
      method: 'POST' as const,
      path: '/api/verify/single',
      input: singleVerifySchema,
      responses: {
        200: verificationResultSchema,
        400: errorSchemas.validation,
        500: errorSchemas.internal,
      },
    },
    bulk: {
      method: 'POST' as const,
      path: '/api/verify/bulk',
      input: bulkVerifySchema,
      responses: {
        200: z.object({
          results: z.array(verificationResultSchema),
          total: z.number(),
          valid_count: z.number(),
          risky_count: z.number(),
          invalid_count: z.number(),
        }),
        400: errorSchemas.validation,
        500: errorSchemas.internal,
      },
    },
  },
};

// Helper to build URLs with params (not strictly needed for these simple routes but good practice)
export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
