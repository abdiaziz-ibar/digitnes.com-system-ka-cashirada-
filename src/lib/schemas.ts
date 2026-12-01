import { z } from "zod";

export const courseSchema = z.object({
  title: z.string().trim().min(2, "Enter a course title").max(160),
  description: z.string().trim().max(2000).default(""),
  category: z.string().trim().min(1).max(60).default("General"),
  subject: z.string().trim().max(80).default(""),
});

export const patchCourseSchema = courseSchema.partial().extend({ status: z.enum(["DRAFT", "PUBLISHED"]).optional() });

export const grantCreateSchema = z.object({
  courseId: z.string().min(1),
  holderName: z.string().trim().min(2, "Enter the person's name").max(120),
  contact: z.string().trim().max(160).optional().nullable(),
  password: z.string().min(8, "Password needs at least 8 characters").max(100).optional(),
  expiresAt: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional().nullable(),
});

export const grantPatchSchema = z.object({
  holderName: z.string().trim().min(2).max(120).optional(),
  contact: z.string().trim().max(160).nullable().optional(),
  enabled: z.boolean().optional(),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  revoke: z.boolean().optional(),
  newPassword: z.string().min(8).max(100).optional(),
  regenerateToken: z.boolean().optional(),
});
