"use client";
import { useFieldArray, useWatch, type UseFormReturn } from "react-hook-form";
import { Plus, X } from "lucide-react";
import { Button } from "./ui/button";
import { MAX_CUSTOM_FIELDS, type CustomFieldsFormInput, type CustomFieldsForm } from "../lib/custom-fields";

export default function CustomFieldsEditor({ customForm, isPending, entityLabel, inputClass }: {
  customForm: UseFormReturn<CustomFieldsFormInput, unknown, CustomFieldsForm>;
  isPending: boolean;
  entityLabel: "client" | "project";
  inputClass: string;
}) {
  const INPUT_CLASS = inputClass;
  const { fields, append, remove } = useFieldArray({ control: customForm.control, name: "customFields" });
  const customFieldValues = useWatch({ control: customForm.control, name: "customFields" });
  return (
            <fieldset
              disabled={isPending}
              className="space-y-3 border-t border-border pt-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <legend className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Custom Metadata Attributes
                  </legend>
                  <p className="text-[11px] text-muted-foreground">
                    Extra details saved only for this {entityLabel}. Up to 30 fields.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={fields.length >= MAX_CUSTOM_FIELDS || isPending}
                  onClick={() => append({ name: "", type: "text", value: "" })}
                  className="gap-1 text-xs"
                >
                  <Plus className="size-3.5" /> Add Attribute
                </Button>
              </div>

              {fields.length === 0 && (
                <p className="text-xs italic text-muted-foreground">
                  No custom attributes added.
                </p>
              )}

              {fields.map((field, index) => {
                const errors = customForm.formState.errors.customFields?.[index];
                return (
                  <div
                    key={field.id}
                    className="grid grid-cols-1 items-start gap-3 rounded-xl border border-border bg-muted/20 p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-4">
                      <label
                        htmlFor={`custom-name-${field.id}`}
                        className="mb-1 block text-[10px] font-semibold uppercase text-muted-foreground"
                      >
                        Attribute Name *
                      </label>
                      <input
                        id={`custom-name-${field.id}`}
                        {...customForm.register(`customFields.${index}.name`)}
                        maxLength={80}
                        placeholder="e.g. Tax Identification No"
                        className={INPUT_CLASS}
                      />
                      {errors?.name && (
                        <p role="alert" className="mt-1 text-xs text-destructive">
                          {errors.name.message}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-3">
                      <label
                        htmlFor={`custom-type-${field.id}`}
                        className="mb-1 block text-[10px] font-semibold uppercase text-muted-foreground"
                      >
                        Type
                      </label>
                      <select
                        id={`custom-type-${field.id}`}
                        {...customForm.register(`customFields.${index}.type`)}
                        className={INPUT_CLASS}
                      >
                        <option value="text">Text</option>
                        <option value="date">Date</option>
                      </select>
                    </div>

                    <div className="sm:col-span-4">
                      <label
                        htmlFor={`custom-value-${field.id}`}
                        className="mb-1 block text-[10px] font-semibold uppercase text-muted-foreground"
                      >
                        Value
                      </label>
                      {customFieldValues[index]?.type === "date" ? (
                        <input
                          type="date"
                          id={`custom-value-${field.id}`}
                          {...customForm.register(`customFields.${index}.value`)}
                          className={INPUT_CLASS}
                        />
                      ) : (
                        <input
                          id={`custom-value-${field.id}`}
                          {...customForm.register(`customFields.${index}.value`)}
                          maxLength={2000}
                          placeholder="Attribute value"
                          className={INPUT_CLASS}
                        />
                      )}
                      {errors?.value && (
                        <p role="alert" className="mt-1 text-xs text-destructive">
                          {errors.value.message}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-1 flex justify-end pt-5">
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        aria-label={`Remove attribute ${index + 1}`}
                        className="text-muted-foreground hover:text-destructive p-1 rounded transition"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </fieldset>
  );
}
