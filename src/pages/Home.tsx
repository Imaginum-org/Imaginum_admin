import type { ReactNode } from "react";
import type { Data } from "../store";
import { ago, cn, niceDay, olderThanDay, time } from "../lib";
import { CALL, Chip, Empty, Title } from "../ui";

export default function Home({ data }: { data: Data }) {
  const now = Date.now();
  const leads = data.leads.filter((l) => l.status === "new").reverse(); // longest wait first
  const upcoming = data.calls
    .filter((c) => (c.status === "pending" || c.status === "confirmed") && +new Date(c.starts_at) > now - 36e5)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const applications = data.applications.filter((a) => a.status === "new").reverse();
  const late = [...leads, ...data.calls.filter((c) => c.status === "pending"), ...applications].filter((x) => olderThanDay(x.created_at)).length;

  const stats = [
    { label: "New leads", n: leads.length, href: "#/leads" },
    { label: "Upcoming calls", n: upcoming.length, href: "#/calls" },
    { label: "New applications", n: applications.length, href: "#/applications" },
    { label: "Waiting over 24h", n: late, href: "#/leads", alert: late > 0 },
  ];

  return (
    <>
      <Title sub="What needs you today.">Hi, {data.me.name.split(" ")[0]}</Title>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <a key={s.label} href={s.href} className={cn("panel p-5 hover:ring-cobalt/30", s.alert && "!bg-cobalt text-white")}>
            <p className={cn("text-[13.5px]", s.alert ? "text-white/80" : "text-muted")}>{s.label}</p>
            <p className="mt-3 font-pixel text-[34px] font-bold leading-none">{s.n}</p>
          </a>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <List title="Leads to answer" empty="No new leads. You're all caught up.">
          {leads.slice(0, 6).map((l) => (
            <Row key={l.id} href={`#/leads/${l.id}`} title={l.name} sub={[l.service, l.company].filter(Boolean).join(" · ")} right={<Wait at={l.created_at} />} />
          ))}
        </List>
        <List title="Upcoming calls" empty="No calls booked.">
          {upcoming.slice(0, 6).map((c) => (
            <Row key={c.id} href={`#/calls/${c.id}`} title={c.name} sub={`${niceDay(c.starts_at)}, ${time(c.starts_at)}`} right={<Chip options={CALL} value={c.status} />} />
          ))}
        </List>
        <List title="Applications to read" empty="No new applications.">
          {applications.slice(0, 6).map((a) => (
            <Row key={a.id} href={`#/applications/${a.id}`} title={a.name} sub={a.role} right={<Wait at={a.created_at} />} />
          ))}
        </List>
        <List title="Projects in progress" empty="Nothing in progress.">
          {data.projects.filter((p) => p.status === "In progress" || p.status === "Launching soon").map((p) => (
            <Row key={p.slug} href={`#/projects/${p.slug}`} title={p.name} sub={p.client} right={<span className="text-[13px] text-muted">{p.phase}</span>} />
          ))}
        </List>
      </div>
    </>
  );
}

const Wait = ({ at }: { at: string }) => <span className={cn("whitespace-nowrap text-[13px]", olderThanDay(at) ? "font-medium text-red-700" : "text-muted")}>{ago(at)}</span>;

function List({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  return (
    <section className="panel overflow-hidden">
      <h2 className="border-b border-line px-5 py-3.5 text-[15px] font-medium">{title}</h2>
      {children.length ? <div className="divide-y divide-line">{children}</div> : <Empty>{empty}</Empty>}
    </section>
  );
}

function Row({ href, title, sub, right }: { href: string; title: string; sub: string; right: ReactNode }) {
  return (
    <a href={href} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-cobalt/[0.03]">
      <span className="min-w-0">
        <span className="block truncate text-[15px]">{title}</span>
        <span className="block truncate text-[13px] text-muted">{sub || "No details"}</span>
      </span>
      {right}
    </a>
  );
}
