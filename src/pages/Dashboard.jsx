import React from "react";
import {
  Megaphone,
  MessageSquareText,
  Clock3,
  CheckCircle2,
  ArrowRight,
  Plus,
  ChevronRight,
  Inbox,
  Pencil,
  Route,
  Users,
  MapPin,
  RefreshCw,
} from "lucide-react";
import {
  SectionHead,
  StatusPill,
  CategoryPill,
} from "../components/Common.jsx";

export default function Dashboard({
  announcements,
  feedback,
  goto,
  setEditing,
  setSelectedFeedback,
  setSelectedAnnouncement,
  role,
  refresh,
  loading,
  loadError,
}) {
  const reviews = role === "feedback_admin";
  if (!reviews && role !== "announcement_admin") return null;
  const total = [
    Megaphone,
    "Total announcements",
    announcements.length,
    "text-teal bg-mint",
  ];
  const resolved = feedback.filter((item) => item.status === "Resolved").length;
  const ready = !loading && !loadError;
  const cards = reviews
    ? [
        total,
        [
          MessageSquareText,
          "Total feedback",
          ready ? feedback.length : "—",
          "text-blue-700 bg-blue-50",
        ],
        [
          Clock3,
          "Open reports",
          ready ? feedback.length - resolved : "—",
          "text-amber-700 bg-amber-50",
        ],
        [
          CheckCircle2,
          "Resolved reports",
          ready ? resolved : "—",
          "text-emerald-700 bg-emerald-50",
        ],
      ]
    : [
        total,
        [
          Route,
          "Road closures",
          announcements.filter((a) => a.category === "Road Closure").length,
          "text-blue-700 bg-blue-50",
        ],
        [
          Users,
          "Pedestrian access",
          announcements.filter((a) => a.category === "Pedestrian Access")
            .length,
          "text-amber-700 bg-amber-50",
        ],
        [
          MapPin,
          "Locations",
          new Set(announcements.map((a) => a.location?.trim()).filter(Boolean))
            .size,
          "text-emerald-700 bg-emerald-50",
        ],
      ];
  const viewAll = () =>
    goto(reviews ? "manage-feedback" : "manage-announcements");
  const actions = reviews
    ? [
        [Inbox, "Review community feedback", viewAll],
        [RefreshCw, loading ? "Refreshing…" : "Refresh inbox", refresh],
      ]
    : [
        [
          Plus,
          "Create announcement",
          () => {
            setEditing(null);
            viewAll();
          },
        ],
        [Pencil, "Manage published notices", viewAll],
      ];
  const latest = [...(reviews ? feedback : announcements)]
    .sort((a, b) =>
      reviews
        ? Date.parse(b.createdAt) - Date.parse(a.createdAt)
        : String(b.date || "").localeCompare(String(a.date || "")),
    )
    .slice(0, 4);
  return (
    <section className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      <SectionHead
        eyebrow="Administrator workspace"
        title="Project dashboard"
        description={
          reviews
            ? "Feedback Administrator · Review community reports and update their status."
            : "Announcement Administrator · Manage construction notices and access information."
        }
      />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([Icon, label, count, style]) => (
          <div className="panel p-6" key={label}>
            <div className={"inline-flex rounded-xl p-3 " + style}>
              <Icon size={23} />
            </div>
            <p className="mt-5 text-3xl font-extrabold">{count}</p>
            <p className="mt-1 text-sm font-semibold text-slate-500">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="panel min-w-0 p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-extrabold">
              {reviews ? "Latest feedback" : "Latest announcements"}
            </h3>
            <button
              onClick={viewAll}
              className="shrink-0 text-sm font-bold text-teal"
            >
              View all <ArrowRight size={15} className="inline" />
            </button>
          </div>
          <div className="mt-5 divide-y divide-slate-100">
            {reviews && !ready ? (
              <p role="status" className="py-5 text-sm text-slate-500">
                {loadError || "Loading reports…"}
              </p>
            ) : latest.length ? (
              latest.map((item) => (
                <button
                  onClick={() =>
                    reviews
                      ? setSelectedFeedback(item)
                      : setSelectedAnnouncement(item)
                  }
                  key={item.id}
                  className="flex w-full items-center justify-between gap-3 py-4 text-left"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">
                      {reviews ? item.category : item.title}
                    </span>
                    <span className="block truncate text-xs text-slate-500">
                      {item.location} · {reviews ? item.id : item.date}
                    </span>
                  </span>
                  {reviews ? (
                    <StatusPill status={item.status} />
                  ) : (
                    <CategoryPill category={item.category} />
                  )}
                </button>
              ))
            ) : (
              <p className="py-5 text-sm text-slate-500">
                {reviews
                  ? "No feedback submitted."
                  : "No announcements published."}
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
            {actions.map(([Icon, label, action], i) => (
              <button
                key={label}
                disabled={reviews && i === 1 && loading}
                onClick={action}
                className={
                  "flex w-full items-center justify-between rounded-xl p-4 text-sm font-bold " +
                  (i === 0 ? "bg-mint text-teal" : "bg-slate-50")
                }
              >
                <span className="flex items-center gap-3">
                  <Icon size={19} />
                  {label}
                </span>
                <ChevronRight size={18} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
