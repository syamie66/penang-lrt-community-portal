import React, { useState } from "react";

import { Search, Mail, CalendarDays, Eye, ClipboardList } from "lucide-react";

import { Modal, SectionHead, StatusPill } from "../components/Common.jsx";

import { supabase } from "../lib/supabase.js";

const dateFormat = new Intl.DateTimeFormat("en-MY", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kuala_Lumpur",
});
const displayDate = (value) => dateFormat.format(new Date(value)) + " (MYT)";

function FeedbackTracking() {
  const [email, setEmail] = useState("");
  const [matchingFeedback, setReports] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedFeedback, setSelectedFeedback] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSearch(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setHasSearched(false);
    try {
      const { data, error } = await supabase.rpc("lrt_track_by_email", {
        p_email: email.trim(),
      });
      if (error) throw error;
      setReports(data ?? []);
      setHasSearched(true);
    } catch {
      setError("Could not check your reports. Please try again later.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto w-full min-w-0 max-w-5xl px-5 py-12 lg:px-8">
      {/* PAGE HEADING */}
      <SectionHead
        eyebrow="Community Feedback Tracking"
        title="Track Your Feedback"
        description="Enter your email address to view your submitted feedback and check its status."
      />

      {/* EMAIL SEARCH */}
      <div className="panel min-w-0 p-6 sm:p-8">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-mint p-3 text-teal">
            <Mail size={24} />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-extrabold">Find Your Feedback</h3>
            <p className="mt-1 text-sm text-slate-500">
              Search using your email address.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSearch}
          className="flex flex-col gap-4 sm:flex-row sm:items-end"
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="feedback-email" className="field-label">
              Email Address
            </label>
            <input
              id="feedback-email"
              type="email"
              required
              disabled={busy}
              maxLength={150}
              autoComplete="email"
              className="field w-full min-w-0"
              placeholder="name@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
                setHasSearched(false);
              }}
            />
          </div>

          <button
            disabled={busy}
            type="submit"
            className="primary justify-center"
          >
            <Search size={18} />
            {busy ? "Checking…" : "View My Feedback"}
          </button>
        </form>
        {error && (
          <p className="mt-4 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
      </div>

      {/* MATCHING REPORTS */}
      {hasSearched && (
        <div className="mt-8 min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xl font-extrabold">Your Feedback History</h3>
            <span className="rounded-full bg-mint px-4 py-2 text-xs font-bold text-teal">
              {matchingFeedback.length}{" "}
              {matchingFeedback.length === 1 ? "Report" : "Reports"}
            </span>
          </div>

          {matchingFeedback.length > 0 ? (
            <div className="min-w-0 space-y-4">
              {matchingFeedback.map((item) => (
                <article
                  key={item.reference_ending + item.submitted_at}
                  className="panel min-w-0 max-w-full overflow-hidden p-6"
                >
                  {/* TRACKING REFERENCE AND STATUS */}
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase text-slate-500">
                        Tracking Reference · Last 8 characters
                      </p>
                      <p className="mt-1 break-all font-mono text-sm font-extrabold text-teal">
                        {item.reference_ending}
                      </p>
                    </div>
                    <StatusPill status={item.status} />
                  </div>

                  <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
                    <CalendarDays size={17} className="shrink-0 text-teal" />
                    <span>Submitted: {displayDate(item.submitted_at)}</span>
                  </p>
                  {item.history?.length > 0 && (
                    <div className="mt-4 rounded-xl bg-mint/50 p-4 text-sm text-teal">
                      Last update:{" "}
                      {displayDate(item.history[item.history.length - 1].at)}
                    </div>
                  )}
                  <button
                    type="button"
                    className="secondary mt-5"
                    onClick={() => setSelectedFeedback(item)}
                  >
                    <Eye size={17} />
                    View Details
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="panel p-10 text-center">
              <ClipboardList size={35} className="mx-auto text-slate-400" />
              <h3 className="mt-4 text-lg font-bold">No Feedback Found</h3>
              <p className="mt-2 text-sm text-slate-500">
                No feedback records were found for this email address.
              </p>
            </div>
          )}
        </div>
      )}

      {selectedFeedback && (
        <Modal
          title="Feedback details"
          onClose={() => setSelectedFeedback(null)}
        >
          <div className="flex items-center justify-between gap-3">
            <strong>
              Report ending in {selectedFeedback.reference_ending}
            </strong>
            <StatusPill status={selectedFeedback.status} />
          </div>
          <h3 className="mt-6 font-bold">Status history</h3>
          <ol className="mt-4 space-y-4 border-l-2 border-teal pl-4">
            {[
              { status: "Submitted", at: selectedFeedback.submitted_at },
              ...(selectedFeedback.history || []),
            ].map((entry, i) => (
              <li key={i}>
                <StatusPill status={entry.status} />
                <p className="mt-1 text-sm text-slate-500">
                  {displayDate(entry.at)}
                </p>
              </li>
            ))}
          </ol>
        </Modal>
      )}
    </section>
  );
}

export default FeedbackTracking;
