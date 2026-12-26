"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, CreditCard, X } from "lucide-react";

interface PlanInfo {
  slug: string;
  name: string;
  tagline: string;
  mock_credits: number;
  evaluation_credits: number;
  price_bdt: number;
}

export default function PlanCheckoutModal({ plan }: { plan: PlanInfo }) {
  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState<"bkash" | "nagad" | "bank_transfer">("bkash");
  const [trxId, setTrxId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg("");
    setErrorMsg("");
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_slug: plan.slug,
          provider,
          trx_id: trxId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Payment submission failed");
      setMsg(data.message || "Payment submitted for admin verification.");
      setTrxId("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error submitting payment");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-rose-600 text-white text-xs font-bold transition-colors text-center block cursor-pointer"
      >
        Activate Plan →
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full space-y-4 shadow-xl text-left">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-rose-600" />
                <h3 className="text-base font-black text-slate-900">{plan.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-bold text-slate-900">
                Amount: ৳{plan.price_bdt.toLocaleString()} ({plan.mock_credits} Mocks +{" "}
                {plan.evaluation_credits} Evaluations)
              </p>
              <p className="text-slate-600">
                Send Money / Payment to bKash or Nagad: <span className="font-bold">01738-474611</span>
              </p>
            </div>

            {msg ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-2">
                <div className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{msg}</span>
                </div>
                <Link href="/dashboard" className="inline-block font-bold underline">
                  Go to Student Dashboard →
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Payment Method</label>
                  <select
                    value={provider}
                    onChange={(e) => setProvider(e.target.value as typeof provider)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="bkash">bKash</option>
                    <option value="nagad">Nagad</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Transaction ID (TrxID / Reference)
                  </label>
                  <input
                    type="text"
                    required
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder="e.g. BKA9X21K88"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs font-bold text-rose-600">
                    {errorMsg}{" "}
                    {errorMsg.toLowerCase().includes("login") && (
                      <Link href="/login" className="underline ml-1">
                        Login now →
                      </Link>
                    )}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? "Submitting..." : "Submit Payment"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
