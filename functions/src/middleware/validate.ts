import type { z } from "zod";

export function parseWithSchema<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  input: unknown
):
  | { ok: true; data: z.output<TSchema> }
  | { ok: false; error: string; issues: { path: string; message: string }[] } {
  const result = schema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }

  const issues = result.error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));

  return {
    ok: false,
    error: issues[0]?.message || "Validation failed",
    issues,
  };
}
