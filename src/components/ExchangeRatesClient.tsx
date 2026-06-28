"use client";

import React, { useState, useTransition } from "react";
import { updateExchangeRate } from "../actions/finance";
import {
  Globe,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
} from "lucide-react";

interface Currency {
  id: string;
  code: string;
  name: string;
  symbol: string;
  exchangeRate: number;
}

interface ExchangeRatesClientProps {
  initialCurrencies: Currency[];
}

export default function ExchangeRatesClient({
  initialCurrencies,
}: ExchangeRatesClientProps) {
  const [currencies, setCurrencies] = useState<Currency[]>(initialCurrencies);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRate, setEditRate] = useState<string>("");
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleStartEdit = (curr: Currency) => {
    setEditingId(curr.id);
    setEditRate(String(curr.exchangeRate));
  };

  const handleCancelEdit = () => {
    setEditingId(null);
  };

  const handleSave = async (id: string) => {
    setMsg(null);
    const rateNum = parseFloat(editRate);
    if (isNaN(rateNum) || rateNum <= 0) {
      setMsg({
        type: "error",
        text: "Enter a valid positive number for the exchange rate.",
      });
      return;
    }

    startTransition(async () => {
      const res = await updateExchangeRate(id, rateNum);
      if (res.success && res.data) {
        setMsg({ type: "success", text: "Exchange rate updated." });
        setCurrencies((prev) =>
          prev.map((c) => (c.id === id ? { ...c, exchangeRate: rateNum } : c))
        );
        setEditingId(null);
      } else {
        setMsg({
          type: "error",
          text: res.error || "Failed to update exchange rate.",
        });
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Alert Notices */}
      {msg && (
        <div
          role={msg.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${
            msg.type === "success"
              ? "border-emerald-500/25 bg-emerald-500/10 font-medium text-emerald-700 dark:text-emerald-300"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {msg.type === "success" ? (
            <CheckCircle2 className="size-5 shrink-0" />
          ) : (
            <AlertCircle className="size-5 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        {/* Currencies table */}
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:col-span-2">
          <div className="border-b border-border p-5">
            <h3 className="text-base font-semibold text-foreground">
              System Currencies
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Configure base exchange rates relative to USD (1.00 reference).
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="p-4">Code</th>
                  <th className="p-4">Name</th>
                  <th className="p-4">Symbol</th>
                  <th className="p-4 text-right">Rate (per 1.00 USD)</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {currencies.map((curr) => (
                  <tr key={curr.id} className="transition hover:bg-muted/40">
                    <td className="p-4 font-bold text-foreground">
                      <span className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-primary" />
                        {curr.code}
                      </span>
                    </td>
                    <td className="p-4 text-muted-foreground">{curr.name}</td>
                    <td className="p-4 text-muted-foreground">{curr.symbol}</td>
                    <td className="p-4 text-right">
                      {editingId === curr.id ? (
                        <input
                          type="text"
                          value={editRate}
                          onChange={(e) => setEditRate(e.target.value)}
                          aria-label={`Exchange rate for ${curr.code}`}
                          className="w-28 rounded-md border border-input bg-background px-2 py-1 text-right text-xs text-foreground tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                        />
                      ) : (
                        <span className="font-bold text-foreground tabular-nums">
                          {curr.exchangeRate.toFixed(4)}
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      {editingId === curr.id ? (
                        <div className="inline-flex gap-2">
                          <button
                            onClick={() => handleSave(curr.id)}
                            disabled={isPending}
                            className="inline-flex cursor-pointer select-none items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                          >
                            {isPending ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              "Save"
                            )}
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            disabled={isPending}
                            className="cursor-pointer rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs font-semibold text-muted-foreground transition hover:bg-muted disabled:opacity-60"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleStartEdit(curr)}
                          className="cursor-pointer rounded-lg border border-primary/20 bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary transition hover:bg-primary/10"
                        >
                          Modify Rate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {currencies.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="p-12 text-center text-xs text-muted-foreground"
                    >
                      No currencies configured.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Currency guide panel */}
        <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Globe className="size-4.5 text-primary" />
            Conversion Guide
          </h3>
          <p className="text-xs leading-relaxed text-muted-foreground">
            The platform bills across India, USA, Canada, Singapore, and UAE.
            Keep base reference rates accurate relative to USD.
          </p>
          <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Reference Conversions
            </span>
            {[
              { from: "1 USD", to: "86.20 INR" },
              { from: "1 USD", to: "1.37 CAD" },
              { from: "1 USD", to: "1.29 SGD" },
            ].map((row) => (
              <div
                key={row.to}
                className="flex items-center justify-between text-xs"
              >
                <span className="text-muted-foreground tabular-nums">
                  {row.from}
                </span>
                <ArrowRight className="size-3 text-muted-foreground" />
                <span className="font-bold text-foreground tabular-nums">
                  {row.to}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
