
import React, { useEffect, useMemo, useState } from "react";

import {
  TrainFront,
  Menu,
  X,
  Megaphone,
  MessageSquareText,
  ClipboardList,
  LayoutDashboard,
  Inbox,
  ShieldCheck,
} from "lucide-react";

// =====================================================
// DATA AND UTILITY FUNCTIONS
// =====================================================

import {loadNotices,publishNotice,archiveNotice} from "./lib/announcements.js";

// =====================================================
// SHARED COMPONENTS
// =====================================================

import {
  AnnouncementDetails,
  FeedbackDetails,
  Modal,
  AnnouncementForm,
} from "./components/Common.jsx";

// =====================================================
// MAIN PAGES
// =====================================================

import Dashboard from "./pages/Dashboard.jsx";
import Home from "./pages/Home.jsx";
import { supabase } from "./lib/supabase.js";

// =====================================================
// MODULE COMPONENTS
// =====================================================

import ConstructionAnnouncements from "./modules/ConstructionAnnouncements.jsx";
import CommunityFeedback from "./modules/CommunityFeedback.jsx";
import FeedbackTracking from "./modules/FeedbackTracking.jsx";
import AnnouncementManagement from "./modules/AnnouncementManagement.jsx";
import FeedbackManagement from "./modules/FeedbackManagement.jsx";

// =====================================================
// ADMINISTRATOR ROLES
// =====================================================

const roles = {

  announcement_admin: "Announcement Administrator",
  feedback_admin: "Feedback Administrator",
};

function Login({ close }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: form.get("email").trim(),
        password: form.get("password"),
      });
      if (error) setMessage("Unable to sign in. Check your email and password or try again later.");
    } catch {
      setMessage("Unable to reach Supabase. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Administrator sign in" onClose={close}>
      <form className="space-y-5" onSubmit={submit}>
        <p className="text-sm text-slate-600">Visitors can submit and track feedback without signing in.</p>
        <label className="block"><span className="field-label">Email</span>
          <input className="field" name="email" type="email" autoComplete="username" required autoFocus />
        </label>
        <label className="block"><span className="field-label">Password</span>
          <input className="field" name="password" type="password" autoComplete="current-password" required />
        </label>
        {message && <p role="alert" className="text-red-700">{message}</p>}
        <button className="primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </Modal>
  );
}

// Keep the auth callback synchronous. Fetch the role only after React receives the session.
function App() {
  const [id, setId] = useState(undefined);
  const [profile, setProfile] = useState(null);
  const [problem, setProblem] = useState("");
  const publicDestination = React.useRef("home");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user?.id ?? null;
      setId(next);
      setProfile(old => next && old?.user_id === next ? old : null);
      if (!next) setProblem("");
    });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      try {
        const { data, error } = await supabase.from("profiles")
          .select("user_id, full_name, role").eq("user_id", id).single();
        if (error || data?.user_id !== id) throw new Error();
        if (!Object.hasOwn(roles, data.role)) {
          if (active) setProblem("This account has no administrator access. Sign out to use the public portal.");
          return;
        }
        if (active) setProfile(data);
      } catch {
        if (active) setProblem("Could not read your portal role. Check the Supabase project and profile permissions.");
      }
    }
    load();
    return () => { active = false; };
  }, [id, attempt]);

  async function logout(destination = "home") {
    publicDestination.current = destination;
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      setProblem("Sign out failed. Check your connection and try again.");
    }
  }
  if (problem) return (
    <main className="mx-auto max-w-lg p-8 space-y-4">
      <p role="alert">{problem}</p>
      <button className="primary" onClick={() => { setProblem(""); setAttempt(x => x+1); }}>Retry</button>
      <button className="secondary ml-3" onClick={()=>logout()}>Sign out</button>
    </main>
  );
  if (id === undefined || (id && profile?.user_id !== id))
    return <p className="p-10 text-center" role="status">Checking your account…</p>;
  return <Portal key={id || "guest"} profile={id ? profile : null} logout={logout} initialPage={publicDestination.current} />;
}

function Portal({ profile, logout, initialPage }) {
  const [loginOpen, setLoginOpen] = useState(false);
  const notices = profile?.role === "announcement_admin";
  const reviews = profile?.role === "feedback_admin";

  const admin = notices || reviews;
  const accountLabel = profile ? "Sign out" : "Admin login";
  function accountAction() {
    setMobileMenu(false);
    if (profile) logout();
    else setLoginOpen(true);
  }


  // =====================================================
  // 1. DATA STATE
  // =====================================================

  const [announcements, setAnnouncements] = useState([]);
  const [noticeError,setNoticeError] = useState("");
  const [revision,reload] = React.useReducer(n=>n+1,0);
  const [saving,setSaving] = useState(false);
  const [writeError,setWriteError] = useState("");

  const [tab, setTab] = useState(admin ? "dashboard" : initialPage);
  const [restricted, setRestricted] = useState("");
  const [feedback, setFeedback] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(reviews);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!reviews) return;
    let active = true;
    async function loadInbox() {
      setLoading(true);
      setLoadError("");
      try {
        const {data, error} = await supabase.from("feedback")
          .select("feedback_id,reference_number,contact_name,contact_email,category,location,description,status,created_at,updated_at,feedback_history(updated_at,admin_note)")
          .order("created_at", {ascending:false});
        if (error) throw error;
        if (active) setFeedback(data.map(row => ({
          id:row.reference_number, key:row.feedback_id,
          name:row.contact_name || "Community User", email:row.contact_email || "Unavailable",
          location:row.location, category:row.category, description:row.description,
          status:row.status, createdAt:row.created_at, updatedAt:row.updated_at,
          adminNote:[...(row.feedback_history || [])].sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at))[0]?.admin_note || ""
        })));
      } catch {
        if (active) setLoadError("Unable to load the feedback inbox. Check the database setup and connection.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadInbox();
    const refreshInbox = () => setRefresh(value => value + 1);
    window.addEventListener("focus",refreshInbox);
    return () => {active = false; window.removeEventListener("focus",refreshInbox);};
  }, [reviews, refresh, tab]);

  // =====================================================
  // 2. NAVIGATION STATE
  // =====================================================





  const [mobileMenu, setMobileMenu] = useState(false);

  // =====================================================
  // 3. MODAL STATE
  // =====================================================

  const [selectedAnnouncement, setSelectedAnnouncement] =
    useState(null);

  const [selectedFeedback, setSelectedFeedback] =
    useState(null);

  // undefined = form closed
  // null = create announcement
  // object = edit announcement
  const [editing, setEditing] = useState(undefined);

  const [archiveTarget, setArchiveTarget] = useState(null);

  // =====================================================
  // 4. ANNOUNCEMENT SEARCH STATE
  // =====================================================

  const [announcementSearch, setAnnouncementSearch] =
    useState("");

  const [announcementCategory, setAnnouncementCategory] =
    useState("All categories");

  const [adminSearch, setAdminSearch] = useState("");

  // =====================================================
  // 5. FEEDBACK MANAGEMENT SEARCH STATE
  // =====================================================

  const [feedbackSearch, setFeedbackSearch] = useState("");

  const [feedbackStatus, setFeedbackStatus] =
    useState("All statuses");

  // Tracking is managed inside
  // FeedbackTracking.jsx instead of App.jsx.

  // =====================================================
  // 6. Shared published notices. Ignore outdated requests after navigation.
  useEffect(() => {
    let active=true;
    async function fetchNotices() {
      try {
        const rows=await loadNotices();
        if(active) { setAnnouncements(rows); setNoticeError(""); }
      } catch {
        if(active) setNoticeError("Could not refresh announcements. The list may be out of date.");
      }
    }
    fetchNotices();
    const onFocus=()=>reload();
    window.addEventListener("focus",onFocus);
    return ()=>{ active=false; window.removeEventListener("focus",onFocus); };
  },[revision,tab]);
  useEffect(()=>{setWriteError("");},[editing,archiveTarget]);

  // ===
  // 7. NAVIGATION FUNCTIONS
  // =====================================================

  const goto = (page) => {

    if (page === "manage-announcements" && !notices) {
      setMobileMenu(false);
      setRestricted("Announcement Administrator");
      return;
    }
    if (page === "manage-feedback" && !reviews) {
      setMobileMenu(false);
      setRestricted("Feedback Administrator");
      return;
    }
    if (admin && ["announcements","submit","track"].includes(page)) {
      if (window.confirm("Sign out and open the public portal?")) {
        window.scrollTo(0,0);
        logout(page);
      }
      return;
    }
    setTab(page);

    setMobileMenu(false);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });

  };

  // =====================================================
  // MODULE 2: COMMUNITY FEEDBACK SUBMISSION
  // =====================================================

  const addFeedback = async form => {
    const {data,error} = await supabase.rpc("lrt_guest_submit", {
      p_name:form.name.trim(), p_email:form.email.trim(),
      p_category:form.category, p_location:form.location.trim(),
      p_description:form.description.trim()
    });
    if (error || !data) throw new Error("Submission failed");
    return data;
  };

  // =====================================================
  // MODULE 3: ANNOUNCEMENT MANAGEMENT
  // =====================================================

  async function writeNotice(action) {
    if (!notices || saving) return;
    setSaving(true);
    setWriteError("");
    try {
      await action();
      setEditing(undefined);
      setArchiveTarget(null);
      reload();
    } catch (error) {
      setWriteError(["P0002","PGRST116"].includes(error.code)
        ? "This notice has changed. Close the form, refresh and reopen it."
        : "Could not confirm the change. Check your connection and the notice list before retrying.");
    } finally { setSaving(false); }
  }

  // =====================================================
  // MODULE 4: FEEDBACK MANAGEMENT
  // =====================================================

  // Administrator updates feedback status or notes
  const updateFeedback = async (id, data) => {
    const row = feedback.find(item => item.id === id);
    if (!reviews || !row) throw new Error("Report unavailable");
    const {error} = await supabase.rpc("lrt_update_feedback", {
      p_feedback_id:row.key, p_status:data.status, p_note:data.adminNote || null
    });
    if (error) throw error;
    setRefresh(value => value+1);
  };

  // =====================================================
  // 8. PUBLIC ANNOUNCEMENT FILTERING
  // =====================================================

  const filteredAnnouncements = useMemo(() => {

    return announcements

      .filter((announcement) => {

        const matchesCategory =
          announcementCategory === "All categories" ||
          announcement.category === announcementCategory;

        const searchableText = `
          ${announcement.title}
          ${announcement.description}
          ${announcement.location}
        `.toLowerCase();

        const matchesSearch = searchableText.includes(
          announcementSearch.trim().toLowerCase()
        );

        return matchesCategory && matchesSearch;

      })

      .sort((a, b) => b.date.localeCompare(a.date));

  }, [
    announcements,
    announcementCategory,
    announcementSearch,
  ]);

  // =====================================================
  // 9. ADMIN ANNOUNCEMENT FILTERING
  // =====================================================

  const filteredAdmin = useMemo(() => {

    return announcements

      .filter((announcement) => {

        const searchableText = `
          ${announcement.title}
          ${announcement.location}
          ${announcement.category}
        `.toLowerCase();

        return searchableText.includes(
          adminSearch.trim().toLowerCase()
        );

      })

      .sort((a, b) => b.date.localeCompare(a.date));

  }, [announcements, adminSearch]);

  // =====================================================
  // 10. ADMIN FEEDBACK FILTERING
  // =====================================================

  const filteredFeedback = useMemo(() => {

    return feedback

      .filter((item) => {

        const matchesStatus =
          feedbackStatus === "All statuses" ||
          item.status === feedbackStatus;

        const searchableText = `
          ${item.id}
          ${item.category}
          ${item.location}
          ${item.name}
        `.toLowerCase();

        const matchesSearch = searchableText.includes(
          feedbackSearch.trim().toLowerCase()
        );

        return matchesStatus && matchesSearch;

      })

      .sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );

  }, [
    feedback,
    feedbackStatus,
    feedbackSearch,
  ]);

  // =====================================================
  // 11. FEATURED ANNOUNCEMENT
  // =====================================================

  const featured =

    [...announcements]
      .filter((announcement) => announcement.featured)
      .sort((a, b) => b.date.localeCompare(a.date))[0]

    ||

    [...announcements]
      .sort((a, b) => b.date.localeCompare(a.date))[0];

  // Prefer an actual road/walking-route notice for the top strip.
  const topNotice = announcements.find((item) =>
    /alternative.*(road|walking|route)|road.*diversion|walking.*route/i.test(
      `${item.title} ${item.category}`
    )
  ) || featured;

  // =====================================================
  // 12. NAVIGATION MENU
  // =====================================================

  const navItems = admin

    ? [
        ["dashboard", "Dashboard", LayoutDashboard],

        [
          "manage-announcements",
          "Announcements",
          Megaphone,
        ],

        ["manage-feedback", "Feedback inbox", Inbox],
      ]

    : [
        ["home", "Home", LayoutDashboard],

        ["announcements", "Announcements", Megaphone],

        ["submit", "Submit feedback", MessageSquareText],

        ["track", "Track feedback", ClipboardList],
      ];

  // =====================================================
  // 13. USER INTERFACE
  // =====================================================

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f9fa] text-navy">

      {/* ============================================= */}
      {/* TOP NOTICE BAR (replaces demonstration strip) */}
      {/* ============================================= */}

      {!admin && (
        <div className="lrt-top-notice" role="region" aria-label="Construction notice">
          <div className="lrt-top-notice-inner">
            <span className="lrt-top-notice-dot" aria-hidden="true" />
            <span className="lrt-top-notice-text">
              {topNotice ? "Alternative Road & Walking Route Information" : "View Construction Announcements"}
            </span>
            <button
              type="button"
              className="lrt-top-notice-link"
              onClick={() => {
                if (topNotice) {
                  setSelectedAnnouncement(topNotice);
                } else {
                  goto("announcements");
                }
              }}
            >
              View Notice <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      )}

      {/* ============================================= */}
      {/* HEADER AND NAVIGATION */}
      {/* ============================================= */}

      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 backdrop-blur">

        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 lg:px-8">

          {/* WEBSITE LOGO */}
          <button
            type="button"
            className="flex min-w-0 items-center gap-3 text-left"
            onClick={() =>
              goto(admin ? "dashboard" : "home")
            }
          >

            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal text-white">
              <TrainFront size={25} />
            </span>

            <span className="min-w-0">

              <span className="block truncate font-extrabold tracking-tight">
                PENANG <span className="text-teal">LRT</span>
              </span>

              <span className="block truncate text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Mutiara Line · Community Portal
              </span>

            </span>

          </button>

          {/* ======================================= */}
          {/* DESKTOP NAVIGATION */}
          {/* ======================================= */}

          <nav
            className="hidden items-center gap-1 lg:flex"
            aria-label="Main navigation"
          >

            {navItems.map(([id, label]) => (

              <button
                key={id}
                type="button"
                onClick={() => goto(id)}
                className={`
                  navlink
                  ${
                    tab === id
                      ? "bg-mint text-teal"
                      : "text-slate-600 hover:bg-slate-50 hover:text-teal"
                  }
                `}
              >
                {label}
              </button>

            ))}

          </nav>

          {/* ======================================= */}
          {/* ADMIN SWITCH AND MOBILE BUTTON */}
          {/* ======================================= */}

          <div className="flex items-center gap-2">

            <button
              type="button"
              onClick={accountAction}
              aria-label={accountLabel}
              className={`
                hidden items-center gap-2 rounded-xl border
                px-4 py-2.5 text-xs font-bold sm:flex
                ${
                  admin
                    ? "border-teal bg-mint text-teal"
                    : "border-slate-200 bg-white text-slate-700 hover:border-teal"
                }
              `}
            >

              <ShieldCheck size={16} />

              {accountLabel}

            </button>

            <button
              type="button"
              className="rounded-lg p-2 lg:hidden"
              aria-label="Toggle navigation"
              aria-expanded={mobileMenu}
              onClick={() => setMobileMenu(!mobileMenu)}
            >

              {mobileMenu ? <X /> : <Menu />}

            </button>

          </div>

        </div>

        {/* ======================================= */}
        {/* MOBILE NAVIGATION */}
        {/* ======================================= */}

        {mobileMenu && (

          <nav
            className="border-t border-slate-100 bg-white px-4 py-3 lg:hidden"
            aria-label="Mobile navigation"
          >

            {navItems.map(([id, label, Icon]) => (

              <button
                key={id}
                type="button"
                onClick={() => goto(id)}
                className={`
                  flex w-full items-center gap-3 rounded-xl
                  px-4 py-3 text-left text-sm font-bold
                  ${
                    tab === id
                      ? "bg-mint text-teal"
                      : "text-slate-600"
                  }
                `}
              >

                <Icon size={18} />

                {label}

              </button>

            ))}

            <button
              type="button"
              className="mt-2 flex w-full items-center gap-3 rounded-xl bg-navy px-4 py-3 text-sm font-bold text-white"
              onClick={accountAction}
            >

              <ShieldCheck size={18} />

              {accountLabel}

            </button>

          </nav>

        )}

      </header>

      {/* ============================================= */}
      {/* MAIN APPLICATION CONTENT */}
      {/* ============================================= */}

      <main className="flex-1">
        {noticeError && <p className="p-3 text-center text-red-700" role="alert">
          {noticeError} <button className="underline" onClick={()=>reload()}>Retry</button>
        </p>}
        {restricted && (
          <Modal title="Administrator access" onClose={() => setRestricted("")}>
            <p className="text-sm leading-7 text-slate-600">
              This action requires the {restricted} account. Sign out and sign in with the appropriate account.
            </p>
            <button type="button" className="primary mt-5" onClick={() => setRestricted("")}>Close</button>
          </Modal>
        )}
        {loginOpen && <Login close={() => setLoginOpen(false)} />}

        {/* ======================================= */}
        {/* HOME PAGE */}
        {/* ======================================= */}

        {tab === "home" && !admin && (

          <Home
            announcements={announcements}
            featured={featured}
            goto={goto}
            setSelectedAnnouncement={setSelectedAnnouncement}
          />

        )}

        {/* ======================================= */}
        {/* MODULE 1: CONSTRUCTION ANNOUNCEMENTS */}
        {/* ======================================= */}

        {tab === "announcements" && !admin && (

          <ConstructionAnnouncements
            filteredAnnouncements={filteredAnnouncements}
            announcementSearch={announcementSearch}
            setAnnouncementSearch={setAnnouncementSearch}
            announcementCategory={announcementCategory}
            setAnnouncementCategory={setAnnouncementCategory}
            setSelectedAnnouncement={setSelectedAnnouncement}
          />

        )}

        {/* ======================================= */}
        {/* MODULE 2: COMMUNITY FEEDBACK */}
        {/* ======================================= */}

        {tab === "submit" && !admin && (

          <CommunityFeedback
            addFeedback={addFeedback}
          />

        )}

        {/* ======================================= */}
        {/* EMAIL-BASED FEEDBACK TRACKING */}
        {/* ======================================= */}

        {tab === "track" && !admin && (

          <FeedbackTracking />
        )}

        {/* ======================================= */}
        {/* ADMIN DASHBOARD */}
        {/* ======================================= */}

        {tab === "dashboard" && admin && (

          <Dashboard
            announcements={announcements}
            feedback={feedback}
            goto={goto}
            setEditing={notices ? setEditing : () => {}}
            setSelectedFeedback={setSelectedFeedback}
            reviews={reviews}
            loading={loading}
            loadError={loadError}
          />
        )}

        {/* ======================================= */}
        {/* MODULE 3: ANNOUNCEMENT MANAGEMENT */}
        {/* ======================================= */}

        {tab === "manage-announcements" && notices && (

          <AnnouncementManagement
            setEditing={setEditing}
            filteredAdmin={filteredAdmin}
            adminSearch={adminSearch}
            setAdminSearch={setAdminSearch}
            setSelectedAnnouncement={setSelectedAnnouncement}
            setDeleteTarget={setArchiveTarget}
          />

        )}

        {/* ======================================= */}
        {/* MODULE 4: FEEDBACK MANAGEMENT */}
        {/* ======================================= */}

        {tab === "manage-feedback" && reviews && (

          <>
          {loadError && <p className="p-4 text-center" role="alert">{loadError}</p>}
          <FeedbackManagement
            filteredFeedback={filteredFeedback}
            feedbackSearch={feedbackSearch}
            setFeedbackSearch={setFeedbackSearch}
            feedbackStatus={feedbackStatus}
            setFeedbackStatus={setFeedbackStatus}
            setSelectedFeedback={setSelectedFeedback}
          />
          </>

        )}

      </main>

      {/* ============================================= */}
      {/* FOOTER */}
      {/* ============================================= */}

      <footer className="mt-16 bg-navy text-white">

        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 md:grid-cols-[1.2fr_1fr] lg:px-8">

          {/* WEBSITE INFORMATION */}
          <div>

            <div className="flex items-center gap-3">

              <div className="rounded-xl bg-teal p-2">
                <TrainFront size={23} />
              </div>

              <div>

                <p className="font-extrabold">
                  PENANG LRT
                </p>

                <p className="text-xs text-slate-400">
                  Mutiara Line Community Portal
                </p>

              </div>

            </div>

          </div>

          {/* QUICK LINKS */}
          <div className="md:justify-self-end">

            <p className="font-extrabold">
              Quick access
            </p>

            <div className="mt-4 flex flex-col items-start gap-3 text-sm text-slate-300">

              <button
                type="button"
                className="hover:text-white"
                onClick={() => {
                  goto("announcements");
                }}
              >
                Construction announcements
              </button>

              <button
                type="button"
                className="hover:text-white"
                onClick={() => {
                  goto("submit");
                }}
              >
                Submit feedback
              </button>

              <button
                type="button"
                className="hover:text-white"
                onClick={() => {
                  goto("track");
                }}
              >
                Track a report
              </button>

            </div>

          </div>

        </div>

        {/* COPYRIGHT */}
        <div className="border-t border-white/10 px-4 py-5 text-center text-xs text-slate-400">

          © {new Date().getFullYear()} Mutiara Line
          Community Portal

          {" · "}Academic / demonstration use only

          {" · "}Data stored in Supabase

        </div>

      </footer>

      {/* ============================================= */}
      {/* ANNOUNCEMENT DETAILS MODAL */}
      {/* ============================================= */}

      {selectedAnnouncement && (

        <AnnouncementDetails
          item={selectedAnnouncement}
          onClose={() =>
            setSelectedAnnouncement(null)
          }
        />

      )}

      {/* ============================================= */}
      {/* FEEDBACK DETAILS MODAL */}
      {/* ============================================= */}

      {selectedFeedback && reviews && (

        <FeedbackDetails
          key={selectedFeedback.id}
          item={
            feedback.find(
              (item) => item.id === selectedFeedback.id
            ) || selectedFeedback
          }
          isAdmin={reviews}
          onUpdate={updateFeedback}
          onClose={() =>
            setSelectedFeedback(null)
          }
        />

      )}

      {/* ============================================= */}
      {/* CREATE / EDIT ANNOUNCEMENT MODAL */}
      {/* ============================================= */}

      {notices && editing !== undefined && (

        <Modal
          title={
            editing?.id
              ? "Edit announcement"
              : "Create announcement"
          }
          wide
          onClose={() =>
            !saving && setEditing(undefined)
          }
        >

          <AnnouncementForm
            initial={editing || undefined}
            onCancel={() =>
              setEditing(undefined)
            }
            saving={saving}
            writeError={writeError}
            onSave={form=>writeNotice(()=>publishNotice(form))}
          />

        </Modal>

      )}

      {/* ============================================= */}
      {/* ARCHIVE ANNOUNCEMENT CONFIRMATION */}
      {/* ============================================= */}

      {notices && archiveTarget && (

        <Modal
          title="Delete announcement?"
          onClose={() =>
            !saving && setArchiveTarget(null)
          }
        >

          <p className="text-sm leading-7 text-slate-600">

            Remove <b>{archiveTarget.title}</b> from public view? A copy will remain in the database as an archived notice.
          </p>
          {writeError && <p role="alert" className="text-red-700">{writeError}</p>}

          <div className="mt-7 flex justify-end gap-3">

            <button
              type="button"
              className="secondary"
              disabled={saving}
              onClick={() =>
                setArchiveTarget(null)
              }
            >
              Cancel
            </button>

            <button
              type="button"
              className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700"
              disabled={saving}
              onClick={()=>writeNotice(()=>archiveNotice(archiveTarget))}
            >
              {saving ? "Archiving…" : "Delete announcement"}
            </button>

          </div>

        </Modal>

      )}

    </div>
  );
}

// =====================================================
// EXPORT APPLICATION
// =====================================================

export default App;
