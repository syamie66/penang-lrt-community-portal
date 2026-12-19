import React, { useState } from "react";
import { supabase } from "../lib/supabase.js";
import { SectionHead, StatusPill } from "../components/Common.jsx";

const dateLabel = new Intl.DateTimeFormat("en-MY", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuala_Lumpur"
});

export default function FeedbackTracking() {
  const [reports, setReports] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function track(event) {
    event.preventDefault();
    if (busy) return;
    const email = event.currentTarget.elements.email.value.trim();
    setReports(null);
    setError("");
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("lrt_track_by_email", { p_email: email });
      if (error) throw error;
      setReports(data ?? []);
    } catch {
      setError("Unable to check feedback right now. Please try again later.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setReports(null);
    setError("");
  }

  return (
    <section className="mx-auto max-w-2xl px-5 py-12">
      <SectionHead eyebrow="Community feedback" title="Track your feedback"
        description="Enter the email address you used when submitting feedback. No login required." />
      <form className="panel space-y-5 p-6" onSubmit={track} onChange={reset} onReset={reset}>
        <label className="block">
          <span className="field-label">Email address</span>
          <input className="field" name="email" type="email" placeholder="name@example.com"
            autoComplete="email" disabled={busy} required maxLength={150} />
        </label>
        <button type="submit" className="primary w-full" disabled={busy}>
          {busy ? "Checking…" : "Check status"}
        </button>
        {reports !== null && <button type="reset" className="secondary w-full">Clear results</button>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </form>
      <div aria-live="polite" className="mt-6 space-y-4">
        {reports !== null && <p className="font-semibold">
          {reports.length === 0 ? "No reports found for this email address." :
            reports.length === 1 ? "1 report found" : reports.length + " reports found · Newest first"}
        </p>}
        {reports?.map(report => (
          <article className="panel p-6" key={report.reference_ending + report.submitted_at}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold">Report ending in {report.reference_ending}</h3>
              <StatusPill status={report.status} />
            </div>
            <p className="mt-3 text-sm text-slate-600">Submitted {dateLabel.format(new Date(report.submitted_at))} (MYT)</p>
            {report.history?.length > 0 && (
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer font-bold text-teal">Status history</summary>
                <ol className="mt-3 space-y-2 border-l-2 border-teal pl-4">
                  {[{status:"Submitted", at:report.submitted_at}, ...report.history].map((step,i) => (
                    <li key={i}>{step.status} · {dateLabel.format(new Date(step.at))} (MYT)</li>
                  ))}
                </ol>
              </details>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
