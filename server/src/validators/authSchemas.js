import { z } from 'zod';

const emailSchema = z
  .string()
  .trim()
  .email('Enter a valid email address.')
  .max(254, 'Email address is too long.')
  .transform((email) => email.toLowerCase());

const registrationPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .refine((password) => password.trim().length > 0, 'Password cannot contain only spaces.')
  .refine(
    (password) => Buffer.byteLength(password, 'utf8') <= 72,
    'Password must be at most 72 UTF-8 bytes for bcrypt.',
  );

const loginPassword = z
  .string()
  .min(1, 'Password is required.')
  .refine(
    (password) => Buffer.byteLength(password, 'utf8') <= 72,
    'Password must be at most 72 UTF-8 bytes for bcrypt.',
  );

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required.').max(80, 'Name must be 80 characters or fewer.'),
    email: emailSchema,
    password: registrationPassword,
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: loginPassword,
  })
  .strict();
