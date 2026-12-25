import { useEffect, useState, type FormEvent } from "react";
import { Briefcase, CalendarDays, FolderKanban, House, Inbox, KeyRound, LogOut } from "lucide-react";
import { ApiError, signIn } from "./api";
import { load, logout, useStore, type Data } from "./store";
import { cn, useRoute } from "./lib";
import { Field, Mark } from "./ui";
import Home from "./pages/Home";
import { Applications, Leads } from "./pages/Inbox";
import Calls from "./pages/Calls";
import Projects from "./pages/Projects";
import People from "./pages/People";

const PAGES = [
  { id: "home", label: "Home", Icon: House, Page: Home },
  { id: "leads", label: "Leads", Icon: Inbox, Page: Leads, count: (d: Data) => d.leads.filter((l) => l.status === "new").length },
  { id: "calls", label: "Calls", Icon: CalendarDays, Page: Calls, count: (d: Data) => d.calls.filter((c) => c.status === "pending").length },
  { id: "applications", label: "Applications", Icon: Briefcase, Page: Applications, count: (d: Data) => d.applications.filter((a) => a.status === "new").length },
  { id: "projects", label: "Projects", Icon: FolderKanban, Page: Projects },
  { id: "logins", label: "Logins", Icon: KeyRound, Page: People },
] as const;

export default function App() {
  const { data, loggedIn, offline, toast } = useStore();
  const { page } = useRoute();
  const current = PAGES.find((p) => p.id === page) ?? PAGES[0];
  const waiting = data ? PAGES.reduce((n, p) => n + ("count" in p ? p.count(data) : 0), 0) : 0;

  useEffect(() => {
    document.title = `${waiting ? `(${waiting}) ` : ""}${loggedIn ? current.label : "Log in"} · Imaginum Admin`;
  }, [waiting, loggedIn, current.label]);
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would call as cleanup
    window.scrollTo(0, 0);
    document.querySelector("nav [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [current.id]);

  if (!loggedIn) return <Login />;

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[232px_1fr]">
      <aside className="on-cobalt sticky top-0 z-20 bg-cobalt text-white lg:flex lg:h-dvh lg:flex-col lg:p-4">
        <div className="flex items-center justify-between px-4 pt-3 lg:px-2 lg:pb-8 lg:pt-3">
          <a href="#/home" className="flex items-center gap-3">
            <Mark className="h-7" />
            <span className="font-pixel text-[13px] font-bold uppercase">Admin</span>
          </a>
          <button onClick={logout} className="p-2 text-white/75 hover:text-white lg:hidden" aria-label="Log out">
            <LogOut className="size-4" />
          </button>
        </div>
        <nav className="tabs px-3 pb-2 pt-2 lg:flex-col lg:overflow-visible lg:p-0" aria-label="Sections">
          {PAGES.map((p) => {
            const n = data && "count" in p ? p.count(data) : 0;
            const on = p.id === current.id;
            return (
              <a
                key={p.id}
                href={`#/${p.id}`}
                aria-current={on ? "page" : undefined}
                className={cn("flex shrink-0 items-center gap-2.5 rounded-[10px] px-3 py-2 text-[14.5px] lg:py-2.5", on ? "bg-white font-medium text-cobalt" : "text-white/80 hover:bg-white/10 hover:text-white")}
              >
                <p.Icon className="size-[17px]" strokeWidth={1.8} />
                {p.label}
                {n > 0 && <span className={cn("ml-auto px-1.5 font-pixel text-[11px] font-bold leading-[18px]", on ? "bg-cobalt text-white" : "bg-white text-cobalt")}>{n}</span>}
              </a>
            );
          })}
        </nav>
        <div className="mt-auto hidden items-center justify-between gap-2 border-t border-white/15 px-2 pt-4 lg:flex">
          <span className="min-w-0 truncate text-[14px]">{data?.me.name}</span>
          <button onClick={logout} className="p-1.5 text-white/70 hover:text-white" aria-label="Log out" title="Log out">
            <LogOut className="size-4" />
          </button>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-[1120px] px-4 py-7 sm:px-8 lg:py-10">
        {offline && <p className="mb-5 rounded-[10px] bg-amber-100 px-4 py-2.5 text-[14px] text-amber-950">Can't reach the server right now. You're seeing the last saved copy.</p>}
        {data ? <current.Page data={data} /> : <Skeleton />}
      </main>

      <div role="status" aria-live="polite">
        {toast && <p className={cn("fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-[10px] px-4 py-2.5 text-[14px] text-white shadow-lg", toast.bad ? "bg-red-700" : "bg-ink")}>{toast.text}</p>}
      </div>
    </div>
  );
}

const Skeleton = () => (
  <div className="space-y-4" aria-label="Loading">
    <div className="h-9 w-52 rounded-lg bg-cobalt/10" />
    <div className="h-32 rounded-[18px] bg-cobalt/5" />
    <div className="h-64 rounded-[18px] bg-cobalt/5" />
  </div>
);

function Login() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await signIn(String(f.get("username")), String(f.get("password")));
      if (!(await load())) setError("This login is for the client portal, not the admin.");
    } catch (err) {
      const e = err as ApiError;
      setError(e.status === 400 ? "Wrong username or password." : e.status === 429 ? "Too many tries. Wait a minute and try again." : e.message);
    }
    setBusy(false);
  }

  return (
    <main className="dot-grid grid min-h-dvh place-items-center bg-cobalt p-5">
      <form onSubmit={onSubmit} className="w-full max-w-[380px] rounded-[24px] bg-white p-8 shadow-[0_40px_100px_-40px_rgba(3,8,69,0.8)]">
        <Mark className="h-11 text-cobalt" />
        <h1 className="mt-7 text-[28px] font-medium tracking-tight">Imaginum admin</h1>
        <p className="mt-1 text-[14.5px] text-muted">For the team only.</p>
        <div className="mt-7 space-y-4">
          <Field label="Username">
            <input name="username" required autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} className="field" />
          </Field>
          <Field label="Password">
            <input name="password" type="password" required autoComplete="current-password" className="field" />
          </Field>
        </div>
        {error && <p role="alert" className="mt-4 text-[14px] text-red-700">{error}</p>}
        <button disabled={busy} className="key key-blue mt-7 h-12 w-full text-[15px]">{busy ? "Logging in…" : "Log in"}</button>
        <p className="mt-6 text-center text-[13px] text-muted">Forgot your password? Ask Sarthak for a new one.</p>
      </form>
    </main>
  );
}
