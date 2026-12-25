import { useState, type FormEvent } from "react";
import { changePassword, people } from "../api";
import { refresh, toast, update, type Data, type Kind, type Person } from "../store";
import { cn } from "../lib";
import { Confirm, Copyable, Field, Title } from "../ui";

export default function People({ data }: { data: Data }) {
  const admin = data.me.kind === "admin";
  const [fresh, setFresh] = useState<{ name: string; username: string; password: string; kind: Kind } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(body: object, done: (r: { password: string }) => void) {
    setBusy(true);
    try {
      done(await people(body));
      await refresh();
    } catch (e) {
      toast((e as Error).message, true);
    }
    setBusy(false);
  }
  const reset = (p: Person) => run({ action: "reset", id: p.id }, (r) => setFresh({ ...p, password: r.password }));
  const remove = (p: Person) => run({ action: "remove", id: p.id }, () => toast(`${p.name} can't log in any more.`));

  return (
    <>
      <Title sub={admin ? "Create logins and hand out temporary passwords." : "Who has access, and your own password."}>Logins</Title>

      {fresh && (
        <section className="mb-4 rounded-[18px] bg-cobalt p-5 text-white" role="status">
          <p className="text-[15px]">Send this to {fresh.name}. You won't see the password again.</p>
          <div className="mt-4 grid gap-3 rounded-[12px] bg-white p-4 font-mono text-[14.5px] text-ink sm:grid-cols-3">
            <span>{fresh.kind === "client" ? "imaginum.in/login" : "admin.imaginum.in"}</span>
            <Copyable text={fresh.username} />
            <Copyable text={fresh.password} />
          </div>
          <button className="mt-4 text-[14px] text-white/80 hover:underline" onClick={() => setFresh(null)}>I've sent it, hide this</button>
        </section>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Group title="Team" list={data.people.filter((p) => p.kind !== "client")} {...{ data, admin, busy, reset, remove }} />
          <Group title="Clients" list={data.people.filter((p) => p.kind === "client")} {...{ data, admin, busy, reset, remove }} />
        </div>
        <div className="space-y-4">
          {admin && <Create data={data} busy={busy} onCreate={(body, clear) => run(body, (r) => { setFresh({ ...body, password: r.password }); clear(); window.scrollTo(0, 0); })} />}
          <OwnPassword />
        </div>
      </div>
    </>
  );
}

function Group({ title, list, data, admin, busy, reset, remove }: { title: string; list: Person[]; data: Data; admin: boolean; busy: boolean; reset: (p: Person) => void; remove: (p: Person) => void }) {
  return (
    <section className="panel overflow-hidden">
      <h2 className="border-b border-line px-5 py-3.5 text-[15px] font-medium">{title}</h2>
      <div className="divide-y divide-line">
        {list.map((p) => {
          const seen = data.access.filter((a) => a.person === p.id).map((a) => data.projects.find((x) => x.slug === a.project)?.name).filter(Boolean);
          return (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3">
              <div className="min-w-0">
                <p className="text-[15px]">{p.name}{p.id === data.me.id && <span className="text-muted"> (you)</span>}</p>
                <p className="text-[13px] text-muted">{p.username}{p.kind === "client" && ` · ${seen.join(", ") || "no projects yet"}`}</p>
              </div>
              {admin && p.id !== data.me.id ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  {p.kind !== "client" && (
                    <select className="field !w-[108px] !py-1.5 !text-[13.5px]" aria-label={`Role for ${p.name}`} value={p.kind} onChange={(e) => update("people", p.id, { kind: e.target.value as Kind })}>
                      <option value="team">Member</option>
                      <option value="admin">Admin</option>
                    </select>
                  )}
                  <button className="key key-sm" disabled={busy} onClick={() => reset(p)}>New password</button>
                  <Confirm label="Remove" sure="Sure?" onYes={() => remove(p)} />
                </div>
              ) : (
                <span className="text-[13.5px] text-muted">{p.kind === "admin" ? "Admin" : p.kind === "team" ? "Member" : "Client"}</span>
              )}
            </div>
          );
        })}
        {!list.length && <p className="px-5 py-6 text-[14px] text-muted">No client logins yet.</p>}
      </div>
    </section>
  );
}

type NewPerson = { action: "create"; name: string; username: string; kind: Kind; projects: string[] };

function Create({ data, busy, onCreate }: { data: Data; busy: boolean; onCreate: (b: NewPerson, clear: () => void) => void }) {
  const [kind, setKind] = useState<Kind>("client");
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    onCreate({ action: "create", name: String(f.get("name")).trim(), username: String(f.get("username")).trim().toLowerCase(), kind, projects: f.getAll("projects").map(String) }, () => form.reset());
  }
  return (
    <form onSubmit={onSubmit} className="panel space-y-4 p-5">
      <h2 className="text-[15px] font-medium">New login</h2>
      <div className="grid grid-cols-2 gap-1 rounded-[11px] bg-paper p-1" role="group" aria-label="Type of login">
        {(["client", "team"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={cn("rounded-lg py-1.5 text-[14px]", kind === k ? "bg-white font-medium ring-1 ring-cobalt/10" : "text-muted")}>{k === "client" ? "Client" : "Team"}</button>
        ))}
      </div>
      <Field label="Name"><input name="name" required maxLength={80} autoComplete="off" className="field" /></Field>
      <Field label="Username"><input name="username" required pattern="[A-Za-z0-9][A-Za-z0-9._\-]{1,39}" title="Letters and numbers, no spaces" autoComplete="off" autoCapitalize="none" className="field" /></Field>
      {kind === "client" && data.projects.length > 0 && (
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium">Can see</legend>
          <div className="max-h-[168px] space-y-1.5 overflow-y-auto">
            {data.projects.map((p) => (
              <label key={p.slug} className="flex items-center gap-2 text-[14.5px]"><input type="checkbox" name="projects" value={p.slug} className="size-4 accent-cobalt" />{p.name}</label>
            ))}
          </div>
        </fieldset>
      )}
      <button className="key key-blue w-full" disabled={busy}>{busy ? "Working…" : "Create login"}</button>
    </form>
  );
}

function OwnPassword() {
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    try {
      await changePassword(String(new FormData(form).get("password")));
      form.reset();
      toast("Password changed");
    } catch (err) {
      toast((err as Error).message, true);
    }
    setBusy(false);
  }
  return (
    <form onSubmit={onSubmit} className="panel space-y-4 p-5">
      <h2 className="text-[15px] font-medium">Change your password</h2>
      <input type="password" name="password" required minLength={10} autoComplete="new-password" className="field" aria-label="New password" placeholder="At least 10 characters" />
      <button className="key w-full" disabled={busy}>Change password</button>
    </form>
  );
}
