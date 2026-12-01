import { z } from "zod";

export const AUTH_LIMITS = {
  nameMin: 2,
  nameMax: 100,
  passwordMin: 6,
  passwordMax: 128,
} as const;

export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email wajib diisi.")
  .email("Format email tidak valid.");

export const PasswordSchema = z
  .string()
  .min(AUTH_LIMITS.passwordMin, `Kata sandi minimal ${AUTH_LIMITS.passwordMin} karakter.`)
  .max(AUTH_LIMITS.passwordMax, `Kata sandi maksimal ${AUTH_LIMITS.passwordMax} karakter.`);

export const LoginSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
});

export const RegisterSchema = z.object({
  name: z
    .string()
    .trim()
    .min(AUTH_LIMITS.nameMin, `Nama lengkap minimal ${AUTH_LIMITS.nameMin} karakter.`)
    .max(AUTH_LIMITS.nameMax, `Nama lengkap maksimal ${AUTH_LIMITS.nameMax} karakter.`),
  email: EmailSchema,
  password: PasswordSchema,
});

export const ForgotPasswordSchema = z.object({
  email: EmailSchema,
});

const PasswordWithConfirmSchema = z
  .object({
    password: PasswordSchema,
    confirmPassword: z.string().min(1, "Konfirmasi kata sandi wajib diisi."),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Konfirmasi kata sandi tidak cocok.",
      });
    }
  });

export const ResetPasswordSchema = PasswordWithConfirmSchema;
export const ChangePasswordSchema = PasswordWithConfirmSchema;

export type LoginPayload = z.infer<typeof LoginSchema>;
export type RegisterPayload = z.infer<typeof RegisterSchema>;
export type ForgotPasswordPayload = z.infer<typeof ForgotPasswordSchema>;
export type ResetPasswordPayload = z.infer<typeof ResetPasswordSchema>;
export type ChangePasswordPayload = z.infer<typeof ChangePasswordSchema>;
