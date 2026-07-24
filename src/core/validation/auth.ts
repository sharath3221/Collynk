import { z } from 'zod';

export const LoginSchema = z.object({
  email: z
    .string()
    .min(1, { message: 'Email is required' })
    .email({ message: 'Must be a valid email address' })
    .refine((email) => {
      const lower = email.toLowerCase();
      return lower.endsWith('.edu') || lower.includes('.edu.');
    }, {
      message: 'Must use a valid .edu or .edu.in university email',
    }),
});

export const OtpSchema = z.object({
  otp: z
    .string()
    .min(6, { message: 'OTP must be 6 digits' })
    .max(6, { message: 'OTP must be 6 digits' })
    .regex(/^\d+$/, { message: 'OTP must contain only numbers' }),
});

export type LoginFormData = z.infer<typeof LoginSchema>;
export type OtpFormData = z.infer<typeof OtpSchema>;
