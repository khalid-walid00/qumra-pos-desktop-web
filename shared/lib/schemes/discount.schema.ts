import { z } from "zod";

export const discountSchema = z
  .object({
    type: z.enum(["pct", "amount"]),
    value: z
      .number({ invalid_type_error: "القيمة غير صحيحة" })
      .min(0, "القيمة لا يمكن أن تكون سالبة"),
  })
  .superRefine((val, ctx) => {
    if (val.type === "pct" && val.value > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "النسبة لا يمكن أن تتجاوز 100%",
        path: ["value"],
      });
    }
  });

export type DiscountFormValues = z.infer<typeof discountSchema>;
