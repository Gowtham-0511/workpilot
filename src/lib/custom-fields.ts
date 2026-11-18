import { z } from "zod";

export const MAX_CUSTOM_FIELDS = 30;
export const customFieldsSchema = z.array(z.object({
  type: z.enum(["text", "date"]).default("text"),
  name: z.string().trim().min(1, "Enter a custom field name.").max(80, "Field names must be 80 characters or fewer."),
  value: z.string().trim().max(2000, "Field values must be 2,000 characters or fewer."),
})).max(MAX_CUSTOM_FIELDS, "You can add up to 30 custom fields per record.").superRefine((fields, ctx) => {
  const names = new Set<string>();
  fields.forEach((field, index) => {
    if (field.type === "date" && field.value !== "" && !z.iso.date().safeParse(field.value).success) {
      ctx.addIssue({ code: "custom", path: [index, "value"], message: "Enter a valid date in YYYY-MM-DD format." });
    }
    const name = field.name.toLowerCase();
    if (names.has(name)) ctx.addIssue({ code: "custom", path: [index, "name"], message: "Use a unique field name for this record." });
    names.add(name);
  });
});

export const customFieldsFormSchema = z.object({ customFields: customFieldsSchema });
export type CustomFieldsForm = z.infer<typeof customFieldsFormSchema>;
export type CustomFieldsFormInput = z.input<typeof customFieldsFormSchema>;

export function readCustomFields(value: unknown): CustomFieldsForm["customFields"] {
  return customFieldsSchema.parse(value ?? []);
}
