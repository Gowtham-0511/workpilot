"use client";

import { useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, X, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { applyLeave } from "@/actions/employee";
import { leaveFormSchema, requestDays, type LeaveCalendar, type LeaveFormValues } from "@/lib/leave/rules";

interface Props {
  employeeId: string;
  leaveTypes: { id: string; name: string; isPaid: boolean }[];
  calendar: LeaveCalendar;
  onClose: () => void;
  onSuccess: () => void;
}
const control = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60";

export default function BookTimeOffForm({ employeeId, leaveTypes, calendar, onClose, onSuccess }: Props) {
  const [pending, startTransition] = useTransition();
  const defaults: LeaveFormValues = { requestType: "TIME_OFF", leaveTypeId: "", duration: "FULL_DAY", fromDate: "", toDate: "", reason: "" };
  const form = useForm<LeaveFormValues>({ resolver: zodResolver(leaveFormSchema), defaultValues: defaults });
  const values = { ...defaults, ...useWatch({ control: form.control }) };
  const totalDays = requestDays(values, calendar);
  const weekOff = values.requestType === "WEEK_OFF";
  const halfDay = values.duration === "HALF_DAY";
  const error = (name: keyof LeaveFormValues) => form.formState.errors[name]?.message;
  const submit = form.handleSubmit((input) => {
    form.clearErrors("root");
    startTransition(async () => {
      const result = await applyLeave({ employeeId, ...input });
      if (result.success) onSuccess();
      else form.setError("root", { message: result.error || "Could not submit your request. Try again." });
    });
  });
  return <section className="overflow-hidden rounded-xl border border-border bg-card" aria-labelledby="book-time-off-heading">
    <div className="flex items-center justify-between gap-4 border-b border-border bg-primary/10 px-5 py-4 sm:px-6"><h2 id="book-time-off-heading" className="flex items-center gap-2 text-lg font-semibold"><CalendarDays className="size-5 text-primary" />Book Time Off</h2><Button type="button" variant="ghost" size="icon" aria-label="Close time off form" disabled={pending} onClick={onClose}><X /></Button></div>
    <form onSubmit={submit} noValidate className="p-5 sm:p-6">
      <fieldset disabled={pending} className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
        <div><label htmlFor="time-off-type" className="mb-2 block text-sm font-medium">Type</label><select id="time-off-type" className={control} {...form.register("requestType", { onChange: (event) => { if (event.target.value === "WEEK_OFF") { form.setValue("duration", "FULL_DAY"); form.clearErrors("leaveTypeId"); } } })}><option value="TIME_OFF">Time Off</option><option value="WEEK_OFF">Week Off</option></select><p className="mt-1.5 text-xs leading-5 text-muted-foreground">{weekOff ? "Scheduled rest day. Does not count as leave taken." : "Request leave using your country's configured leave types."}</p></div>
        <div><label htmlFor="time-off-leave-type" className="mb-2 block text-sm font-medium">Leave Type{!weekOff && " *"}</label><select id="time-off-leave-type" className={control} disabled={weekOff || pending} aria-invalid={!!error("leaveTypeId")} aria-describedby="leave-type-help" {...form.register("leaveTypeId")}><option value="">{weekOff ? "Scheduled rest day" : "Select Leave Type"}</option>{!weekOff && leaveTypes.map((type) => <option key={type.id} value={type.id}>{type.name}{type.isPaid ? "" : " (Unpaid)"}</option>)}</select><p id="leave-type-help" className="mt-1.5 text-xs text-destructive">{error("leaveTypeId")}</p>{!weekOff && !leaveTypes.length && <p className="text-xs text-muted-foreground">No leave types are configured. Ask your administrator to add them.</p>}</div>
        <div><label htmlFor="time-off-start" className="mb-2 block text-sm font-medium">Start *</label><Input id="time-off-start" type="date" className="h-10 dark:[color-scheme:dark]" min={calendar.joiningDate} max={calendar.exitDate ?? undefined} aria-invalid={!!error("fromDate")} aria-describedby="start-error" onInput={(event) => { const date = event.currentTarget.value; form.setValue("fromDate", date); if (halfDay || !form.getValues("toDate") || date > form.getValues("toDate")) form.setValue("toDate", date); }} {...form.register("fromDate", { onChange: (event) => { if (halfDay || !values.toDate || event.target.value > values.toDate) form.setValue("toDate", event.target.value, { shouldValidate: !!values.toDate }); } })} /><p id="start-error" className="mt-1.5 text-xs text-destructive">{error("fromDate")}</p></div>
        <div><label htmlFor="time-off-duration" className="mb-2 block text-sm font-medium">Duration</label><select id="time-off-duration" className={control} disabled={weekOff || pending} {...form.register("duration", { onChange: (event) => { if (event.target.value === "HALF_DAY") form.setValue("toDate", form.getValues("fromDate")); } })}><option value="FULL_DAY">Full Day</option><option value="HALF_DAY">Half Day</option></select><p className="mt-1.5 text-xs leading-5 text-muted-foreground">{halfDay ? `Single date only. ${calendar.workingHoursPerDay / 2} hours of leave.` : weekOff ? "Scheduled rest days are booked as full days." : "Weekends and public holidays are excluded from leave."}</p></div>
        <div><label htmlFor="time-off-end" className="mb-2 block text-sm font-medium">End *</label><Input id="time-off-end" type="date" className="h-10 dark:[color-scheme:dark]" readOnly={halfDay} min={values.fromDate || calendar.joiningDate} max={calendar.exitDate ?? undefined} aria-invalid={!!error("toDate")} aria-describedby="end-error" onInput={(event) => form.setValue("toDate", event.currentTarget.value)} {...form.register("toDate")} /><p id="end-error" className="mt-1.5 text-xs text-destructive">{error("toDate")}</p></div>
        <div className="flex items-center" aria-live="polite"><p className="text-sm text-muted-foreground">{totalDays > 0 ? <><strong className="text-foreground tabular-nums">{totalDays} {weekOff ? "rest" : "working"} day{totalDays === 1 ? "" : "s"}</strong><span className="mt-1 block text-xs">{weekOff ? "Subject to approval; excluded from leave days taken." : halfDay ? `${calendar.workingHoursPerDay / 2} work hours remain available on this date.` : "Calculated using your country calendar."}</span></> : "Choose eligible dates to see the duration."}</p></div>
        <div className="sm:col-span-2"><label htmlFor="time-off-comments" className="mb-2 block text-sm font-medium">Comments <span className="font-normal text-muted-foreground">(optional)</span></label><textarea id="time-off-comments" rows={3} maxLength={2000} className={`${control} h-auto py-3 placeholder:text-muted-foreground`} placeholder="Add a note for your approver" {...form.register("reason")} /><p className="mt-1.5 text-xs text-destructive">{error("reason")}</p></div>
      </fieldset>
      {form.formState.errors.root && <p role="alert" className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{form.formState.errors.root.message}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-3"><Button type="button" variant="outline" className="h-10" disabled={pending} onClick={onClose}>Cancel</Button><Button type="submit" className="h-10" disabled={pending || totalDays <= 0}><Send />{pending ? "Submitting…" : "Submit for Approval"}</Button></div>
    </form>
  </section>;
}
