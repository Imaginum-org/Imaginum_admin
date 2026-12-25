import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { deleteProject, saveProject, toast, toggleAccess, type Data, type Milestone, type Project } from "../store";
import { cn, go, useRoute } from "../lib";
import { Confirm, Empty, Field, Title } from "../ui";

const STATUSES = ["In progress", "Launching soon", "Live", "Delivered", "Used internally"];
const NEXT = { next: "active", active: "done", done: "next" } as const;
const LABEL = { next: "Up next", active: "In progress", done: "Done" };
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const blank: Project = {
  slug: "", name: "", client: "", status: "In progress", phase: "Planning", summary: "",
  milestones: [{ title: "Discovery & plan", state: "active" }, { title: "Design", state: "next" }, { title: "Build", state: "next" }, { title: "Launch", state: "next" }],
  updates: [], links: [], sort: 100,
};

/** Unsaved edits, kept while you look at other pages. */
let kept: Record<string, Project> = {};

export default function Projects({ data }: { data: Data }) {
  const { id } = useRoute();
  const [drafts, setDrafts] = useState(kept);
  const keep = (next: Record<string, Project>) => setDrafts((kept = next));
  const isNew = id === "new";
  const saved = isNew ? blank : (data.projects.find((p) => p.slug === id) ?? data.projects[0]);
  const key = isNew ? "new" : saved?.slug;
  const draft = saved && (drafts[key!] ?? saved);
  const edit = (change: Partial<Project>) => keep({ ...drafts, [key!]: { ...draft!, ...change } });
  const drop = () => {
    const { [key!]: _gone, ...rest } = drafts;
    keep(rest);
  };

  async function save() {
    const p = { ...draft!, name: draft!.name.trim(), milestones: draft!.milestones.filter((m) => m.title.trim()), updates: draft!.updates.filter((u) => u.title.trim()), links: draft!.links.filter((l) => l.href.trim()) };
    if (!p.name) return toast("Give the project a name first.", true);
    const bad = p.links.find((l) => !/^(https?:\/\/|\/)/i.test(l.href));
    if (bad) return toast(`Links need to start with https:// ("${bad.href}")`, true);
    p.links = p.links.map((l) => ({ ...l, label: l.label.trim() || l.href }));
    if (isNew) {
      p.slug = slugify(p.name);
      if (!p.slug) return toast("Use letters or numbers in the name.", true);
      if (data.projects.some((x) => x.slug === p.slug)) return toast("There's already a project with that name.", true);
    }
    if (await saveProject(p, isNew)) {
      drop();
      toast("Saved. It's live in the client portal.");
      if (isNew) go(`projects/${p.slug}`);
    }
  }

  return (
    <>
      <Title sub="What clients see when they log in on imaginum.in." right={<button className="key" onClick={() => go("projects/new")}><Plus className="size-4" /> New project</button>}>Projects</Title>
      <div className="grid items-start gap-4 lg:grid-cols-[220px_1fr]">
        <nav className="tabs lg:flex-col" aria-label="Projects">
          {data.projects.map((p) => (
            <a key={p.slug} href={`#/projects/${p.slug}`} aria-current={p.slug === key ? "page" : undefined} className={cn("shrink-0 rounded-[10px] px-3.5 py-2.5", p.slug === key ? "bg-white ring-1 ring-cobalt/15" : "hover:bg-cobalt/5")}>
              <span className="block text-[15px] font-medium">{p.name}{drafts[p.slug] && <span className="ml-2 text-[12px] font-normal text-amber-700">unsaved</span>}</span>
              <span className="block text-[13px] text-muted">{p.phase || p.status}</span>
            </a>
          ))}
        </nav>

        {draft ? (
          <div className="space-y-4">
            <section className="panel grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Name"><input className="field" value={draft.name} onChange={(e) => edit({ name: e.target.value })} /></Field>
              <Field label="Client"><input className="field" value={draft.client} onChange={(e) => edit({ client: e.target.value })} /></Field>
              <Field label="Status">
                <select className="field" value={draft.status} onChange={(e) => edit({ status: e.target.value })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
              </Field>
              <Field label="Current phase"><input className="field" value={draft.phase} onChange={(e) => edit({ phase: e.target.value })} /></Field>
              <Field label="Summary" className="sm:col-span-2"><textarea rows={2} className="field resize-y" value={draft.summary} onChange={(e) => edit({ summary: e.target.value })} /></Field>
            </section>

            <Group title="Updates" hint="Newest first" add="Post an update" onAdd={() => edit({ updates: [{ title: "", body: "", date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" }) }, ...draft.updates] })}>
              {draft.updates.map((u, i) => {
                const change = (c: Partial<typeof u>) => edit({ updates: draft.updates.map((x, j) => (j === i ? { ...x, ...c } : x)) });
                return (
                  <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[96px_1fr_auto]">
                    <input className="field col-span-2 self-start sm:col-span-1" aria-label="Date" placeholder="Date" value={u.date ?? ""} onChange={(e) => change({ date: e.target.value || undefined })} />
                    <div className="space-y-2">
                      <input className="field" aria-label="Update title" placeholder="Title" value={u.title} onChange={(e) => change({ title: e.target.value })} />
                      <textarea className="field resize-y" rows={2} aria-label="Update text" placeholder="What changed?" value={u.body} onChange={(e) => change({ body: e.target.value })} />
                    </div>
                    <Remove onClick={() => edit({ updates: draft.updates.filter((_, j) => j !== i) })} />
                  </div>
                );
              })}
            </Group>

            <Group title="Milestones" hint="Click the state to move it along" add="Add a milestone" onAdd={() => edit({ milestones: [...draft.milestones, { title: "", state: "next" }] })}>
              {draft.milestones.map((m, i) => {
                const change = (c: Partial<Milestone>) => edit({ milestones: draft.milestones.map((x, j) => (j === i ? { ...x, ...c } : x)) });
                const move = (to: number) => {
                  const next = [...draft.milestones];
                  next.splice(to, 0, ...next.splice(i, 1));
                  edit({ milestones: next });
                };
                return (
                  <div key={i} className="flex items-center gap-2">
                    <button type="button" onClick={() => change({ state: NEXT[m.state] })} className={cn("w-[104px] shrink-0 rounded-[10px] py-2.5 text-[13px] font-medium", m.state === "done" ? "bg-cobalt text-white" : m.state === "active" ? "bg-amber-100 text-amber-950" : "text-muted ring-1 ring-inset ring-line")}>{LABEL[m.state]}</button>
                    <input className="field" aria-label="Milestone" placeholder="Milestone" value={m.title} onChange={(e) => change({ title: e.target.value })} />
                    <button type="button" className="p-1 text-muted hover:text-ink disabled:opacity-25" aria-label="Move up" disabled={!i} onClick={() => move(i - 1)}><ArrowUp className="size-4" /></button>
                    <button type="button" className="p-1 text-muted hover:text-ink disabled:opacity-25" aria-label="Move down" disabled={i === draft.milestones.length - 1} onClick={() => move(i + 1)}><ArrowDown className="size-4" /></button>
                    <Remove onClick={() => edit({ milestones: draft.milestones.filter((_, j) => j !== i) })} />
                  </div>
                );
              })}
            </Group>

            <Group title="Links" add="Add a link" onAdd={() => edit({ links: [...draft.links, { label: "", href: "" }] })}>
              {draft.links.map((l, i) => {
                const change = (c: Partial<typeof l>) => edit({ links: draft.links.map((x, j) => (j === i ? { ...x, ...c } : x)) });
                return (
                  <div key={i} className="flex items-center gap-2">
                    <input className="field" aria-label="Link name" placeholder="Name" value={l.label} onChange={(e) => change({ label: e.target.value })} />
                    <input className="field" aria-label="Link address" placeholder="https://" value={l.href} onChange={(e) => change({ href: e.target.value })} />
                    <Remove onClick={() => edit({ links: draft.links.filter((_, j) => j !== i) })} />
                  </div>
                );
              })}
            </Group>

            {!isNew && data.me.kind === "admin" && <ClientAccess data={data} slug={key!} />}

            <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-white/95 p-4 shadow-[0_12px_40px_-16px_rgba(6,16,110,0.45)] ring-1 ring-cobalt/10">
              <span className="text-[14px] text-muted">{drafts[key!] ? "You have unsaved changes." : isNew ? "Not created yet." : "Everything is saved."}</span>
              <div className="flex items-center gap-3">
                {!isNew && data.me.kind === "admin" && <Confirm label="Delete" sure="Delete for good?" onYes={() => { void deleteProject(key!); drop(); go("projects"); }} />}
                {drafts[key!] && <button className="key" onClick={drop}>Discard</button>}
                <button className="key key-blue" disabled={!drafts[key!]} onClick={save}>{isNew ? "Create" : "Save"}</button>
              </div>
            </div>
          </div>
        ) : (
          <div className="panel"><Empty>No projects yet.</Empty></div>
        )}
      </div>
    </>
  );
}

function ClientAccess({ data, slug }: { data: Data; slug: string }) {
  const clients = data.people.filter((p) => p.kind === "client");
  return (
    <section className="panel p-5">
      <h2 className="text-[15px] font-medium">Who can see this</h2>
      <p className="mt-1 text-[13.5px] text-muted">The team always can. Changes here save right away.</p>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {clients.map((c) => (
          <label key={c.id} className="flex items-center gap-2 text-[14.5px]">
            <input type="checkbox" className="size-4 accent-cobalt" checked={data.access.some((a) => a.project === slug && a.person === c.id)} onChange={() => toggleAccess(slug, c.id)} />
            {c.name}
          </label>
        ))}
        {!clients.length && <a href="#/logins" className="text-[14px] text-cobalt-light hover:underline">Create a client login first</a>}
      </div>
    </section>
  );
}

function Group({ title, hint, add, onAdd, children }: { title: string; hint?: string; add: string; onAdd: () => void; children: ReactNode[] }) {
  return (
    <section className="panel p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-medium">{title}{hint && <span className="ml-2 text-[13px] font-normal text-muted">{hint}</span>}</h2>
        <button type="button" className="key key-sm" onClick={onAdd}><Plus className="size-3.5" /> {add}</button>
      </div>
      <div className="space-y-3">{children.length ? children : <p className="text-[14px] text-muted">None yet.</p>}</div>
    </section>
  );
}

const Remove = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="self-start p-2.5 text-muted hover:text-red-700" aria-label="Remove" onClick={onClick}><X className="size-4" /></button>
);
