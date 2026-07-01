import { z } from "zod";

export const noteSchema = z.object({
  text: z.string().max(500, "الملاحظة طويلة جداً").trim(),
});

export type NoteFormValues = z.infer<typeof noteSchema>;
