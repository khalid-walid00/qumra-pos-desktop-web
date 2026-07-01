import { z } from "zod";

const SAUDI_PHONE_RE = /^(?:\+?9665\d{8}|05\d{8})$/;

export const customerSchema = z.object({
  fullname: z.string().min(2, "الاسم قصير جداً").max(60, "الاسم طويل جداً").trim(),
  phone: z
    .string()
    .regex(SAUDI_PHONE_RE, "رقم الجوال غير صحيح")
    .optional()
    .or(z.literal("")),
  email: z.string().email("بريد إلكتروني غير صحيح").optional().or(z.literal("")),
});

export type CustomerFormValues = z.infer<typeof customerSchema>;
