import React, { useEffect, useMemo, useState } from "react";
import {
  TrainFront,
  Menu,
  X,
  ArrowRight,
  ArrowUpRight,
  Megaphone,
  MessageSquareText,
  ClipboardList,
  MapPin,
  CalendarDays,
  Search,
  SlidersHorizontal,
  Plus,
  Pencil,
  Trash2,
  Eye,
  Clock3,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  ShieldCheck,
  LayoutDashboard,
  Inbox,
  Send,
  CircleHelp,
  Construction,
  Route,
  Users,
  Filter,
  RefreshCw,
  Copy,
  ExternalLink,
} from "lucide-react";
import {
  ANNOUNCEMENT_CATEGORIES,
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_FEEDBACK,
  readStored,
  formatDate,
  makeId,
  categoryStyles,
  statusStyles,
} from "../lib/data.js";
import {
  CategoryPill,
  StatusPill,
  Empty,
  SectionHead,
  AnnouncementCard,
  Modal,
  AnnouncementDetails,
  Field,
  AnnouncementForm,
  FeedbackForm,
  FeedbackDetails,
} from "../components/Common.jsx";

export default function Dashboard({
  announcements,
  feedback,
  goto,
  setEditing,
  setSelectedFeedback,
  reviews,
  loading,
  loadError,
}) {
  const visible = reviews && !loading && !loadError;
  const unavailable = !reviews
    ? "Feedback Administrator access required."
    : loadError || "Loading reports…";

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      <SectionHead
        eyebrow="Administrator workspace"
        title="Project dashboard"
        description="Manage construction notices and track community feedback in this portal."
      />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          [
            Megaphone,
            "Total announcements",
            announcements.length,
            "text-teal bg-mint",
          ],
          [
            MessageSquareText,
            "Total feedback",
            visible ? feedback.length : "—",
            "text-blue-700 bg-blue-50",
          ],
          [
            Clock3,
            "Open reports",
            visible
              ? feedback.filter((f) => f.status !== "Resolved").length
              : "—",
            "text-amber-700 bg-amber-50",
          ],
          [
            CheckCircle2,
            "Resolved reports",
            visible
              ? feedback.filter((f) => f.status === "Resolved").length
              : "—",
            "text-emerald-700 bg-emerald-50",
          ],
        ].map(([Icon, label, count, style]) => (
          <div className="panel p-6" key={label}>
            <div className={`inline-flex rounded-xl p-3 ${style}`}>
              <Icon size={23} />
            </div>
            <p className="mt-5 text-3xl font-extrabold">{count}</p>
            <p className="mt-1 text-sm font-semibold text-slate-500">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="panel p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-extrabold">Latest feedback</h3>
            <button
              onClick={() => goto("manage-feedback")}
              className="text-sm font-bold text-teal"
            >
              View all <ArrowRight size={15} className="inline" />
            </button>
          </div>
          <div className="mt-5 divide-y divide-slate-100">
            {visible &&
              [...feedback]
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .slice(0, 4)
                .map((f) => (
                  <button
                    onClick={() => setSelectedFeedback(f)}
                    key={f.id}
                    className="flex w-full items-center justify-between gap-3 py-4 text-left"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">
                        {f.category}
                      </span>
                      <span className="block truncate text-xs text-slate-500">
                        {f.location} · {f.id}
                      </span>
                    </span>
                    <StatusPill status={f.status} />
                  </button>
                ))}
            {(!visible || !feedback.length) && (
              <p className="py-5 text-sm text-slate-500">
                {visible ? "No feedback submitted." : unavailable}
              </p>
            )}
          </div>
        </div>
        <div className="panel p-6">
          <h3 className="text-lg font-extrabold">Quick actions</h3>
          <p className="mt-2 text-sm text-slate-500">
            Common administration tasks
          </p>
          <div className="mt-6 space-y-3">
            <button
              onClick={() => {
                setEditing(null);
                goto("manage-announcements");
              }}
              className="flex w-full items-center justify-between rounded-xl bg-mint p-4 text-sm font-bold text-teal"
            >
              <span className="flex items-center gap-3">
                <Plus size={19} />
                Create announcement
              </span>
              <ChevronRight size={18} />
            </button>
            <button
              onClick={() => goto("manage-feedback")}
              className="flex w-full items-center justify-between rounded-xl bg-slate-50 p-4 text-sm font-bold"
            >
              <span className="flex items-center gap-3">
                <Inbox size={19} />
                Review community feedback
              </span>
              <ChevronRight size={18} />
            </button>
            <button
              onClick={() => goto("manage-announcements")}
              className="flex w-full items-center justify-between rounded-xl bg-slate-50 p-4 text-sm font-bold"
            >
              <span className="flex items-center gap-3">
                <Pencil size={19} />
                Manage published notices
              </span>
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
