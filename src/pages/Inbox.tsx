import { useState, type ReactNode } from "react";
import { destroy, toast, update, type Application, type Data, type Lead } from "../store";
import { ago, cn, gmail, go, safe, useRoute } from "../lib";
import { APPLICATION, Chip, Confirm, Copyable, Drawer, Empty, Facts, Field, LEAD, Notes, Title, type Option } from "../ui";

interface Row { id: string; created_at: string; name: string; email: string; status: string }

/** Leads and applications work the same way: filter, search, open one. */
function List<T extends Row>({ page, title, sub, rows, options, line, empty, children }: { page: string; title: string; sub: string; rows: T[]; options: Option[]; line: (r: T) => string; empty: string; children: (r: T) => ReactNode }) {
  const { id } = useRoute();
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const shown = rows.filter((r) => (status === "all" || r.status === status) && (!words || `${r.name} ${r.email} ${line(r)}`.toLowerCase().includes(words)));
  const open = rows.find((r) => r.id === id);

  return (
    <>
      <Title sub={sub} right={<input type="search" className="field sm:!w-[240px]" placeholder="Search" aria-label={`Search ${title.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} />}>
        {title}
      </Title>
      <div className="tabs mb-3" role="group" aria-label="Filter by status">
        {[{ value: "all", label: "All" }, ...options].map((o) => {
          const n = o.value === "all" ? rows.length : rows.filter((r) => r.status === o.value).length;
          return (
            <button key={o.value} aria-pressed={status === o.value} onClick={() => setStatus(o.value)} className={cn("shrink-0 rounded-[9px] px-3 py-1.5 text-[14px]", status === o.value ? "bg-cobalt text-white" : "text-muted hover:bg-cobalt/5 hover:text-ink")}>
              {o.label} <span className="ml-0.5 opacity-60">{n}</span>
            </button>
          );
        })}
      </div>
      <div className="panel divide-y divide-line overflow-hidden">
        {shown.map((r) => (
          <a key={r.id} href={`#/${page}/${r.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 px-5 py-3.5 hover:bg-cobalt/[0.03] sm:grid-cols-[1fr_130px_90px]">
            <span className="min-w-0">
              <span className={cn("block truncate text-[15px]", r.status === "new" && "font-medium")}>{r.name}</span>
              <span className="block truncate text-[13.5px] text-muted">{line(r)}</span>
            </span>
            <Chip options={options} value={r.status} />
            <span className="hidden text-right text-[13px] text-muted sm:block">{ago(r.created_at)}</span>
          </a>
        ))}
        {!shown.length && <Empty>{rows.length ? "Nothing matches." : empty}</Empty>}
      </div>
      {open && (
        <Drawer key={open.id} title={open.name} sub={`Received ${ago(open.created_at)}`} onClose={() => go(page)}>
          {children(open)}
        </Drawer>
      )}
    </>
  );
}

const Message = ({ children }: { children: string }) => (children ? <p className="whitespace-pre-wrap break-words rounded-[12px] bg-paper p-4 text-[15px] leading-relaxed">{children}</p> : null);

function StatusField({ options, value, onChange }: { options: Option[]; value: string; onChange: (v: string) => void }) {
  return (
    <Field label="Status">
      <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function Leads({ data }: { data: Data }) {
  const team = data.people.filter((p) => p.kind !== "client");
  return (
    <List<Lead>
      page="leads"
      title="Leads"
      sub="Project briefs sent from the Contact page."
      rows={data.leads}
      options={LEAD}
      line={(l) => [l.service, l.company, team.find((p) => p.id === l.owner)?.name].filter(Boolean).join(" · ") || l.email}
      empty="No leads yet. Briefs from imaginum.in will show up here."
    >
      {(l) => (
        <>
          <a
            className="key key-blue w-full"
            target="_blank"
            rel="noopener noreferrer"
            href={gmail(l.email, "Your project with Imaginum", `Hi ${l.name.split(" ")[0]},\n\nThanks for telling us about your project.\n\n`)}
            onClick={() => {
              if (l.status !== "new") return;
              void update("leads", l.id, { status: "contacted" });
              toast("Marked as contacted");
            }}
          >
            Reply in Gmail
          </a>
          <Facts rows={[["Email", <Copyable text={l.email} />], ["Company", l.company], ["Needs", l.service], ["Timeline", l.timeline]]} />
          <Message>{l.message}</Message>
          <div className="grid grid-cols-2 gap-3">
            <StatusField options={LEAD} value={l.status} onChange={(status) => update("leads", l.id, { status })} />
            <Field label="Owner">
              <select className="field" value={l.owner ?? ""} onChange={(e) => update("leads", l.id, { owner: e.target.value || null })}>
                <option value="">Nobody yet</option>
                {team.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          </div>
          <Notes value={l.notes} onSave={(notes) => update("leads", l.id, { notes })} />
          <Confirm label="Delete lead" sure="Click again to delete for good" onYes={() => { void destroy("leads", l.id); go("leads"); }} />
        </>
      )}
    </List>
  );
}

export function Applications({ data }: { data: Data }) {
  return (
    <List<Application>
      page="applications"
      title="Applications"
      sub="People who applied from the Careers page."
      rows={data.applications}
      options={APPLICATION}
      line={(a) => [a.role, a.college].filter(Boolean).join(" · ") || a.email}
      empty="No applications yet. They'll show up here from imaginum.in/careers."
    >
      {(a) => (
        <>
          <div className="grid grid-cols-2 gap-3">
            <a className="key key-blue" target="_blank" rel="noopener noreferrer" href={safe(a.portfolio)}>Portfolio</a>
            <a className="key" target="_blank" rel="noopener noreferrer" href={safe(a.resume)}>Resume</a>
          </div>
          <Facts rows={[["Email", <Copyable text={a.email} />], ["Role", a.role], ["College", a.college]]} />
          <Message>{a.message}</Message>
          <StatusField options={APPLICATION} value={a.status} onChange={(status) => update("applications", a.id, { status })} />
          <Notes value={a.notes} onSave={(notes) => update("applications", a.id, { notes })} />
          <div className="flex items-center justify-between">
            <a className="key key-sm" target="_blank" rel="noopener noreferrer" href={gmail(a.email, "Your application to Imaginum", `Hi ${a.name.split(" ")[0]},\n\nThanks for applying to Imaginum.\n\n`)}>Email {a.name.split(" ")[0]}</a>
            <Confirm label="Delete" sure="Click again to delete for good" onYes={() => { void destroy("applications", a.id); go("applications"); }} />
          </div>
        </>
      )}
    </List>
  );
}
