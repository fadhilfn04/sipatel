import { z } from 'zod';

export const AccountEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email wajib diisi')
    .email('Format email tidak valid'),
});

export type AccountEmailSchemaType = z.infer<typeof AccountEmailSchema>;
