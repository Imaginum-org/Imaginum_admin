import { useState } from "react";
import { destroy, toast, toggleBlock, update, type Call, type Data } from "../store";
import { ago, cn, fromInput, go, invite, istDay, niceDay, SLOTS, time, toInput, useRoute } from "../lib";
import { CALL, Chip, Confirm, Copyable, Drawer, Empty, Facts, Field, Notes, Title } from "../ui";

/** Today and the next 8 days people can book (the site skips Sundays). */
function days() {
  const out: string[] = [];
  for (let t = Date.now(); out.length < 9; t += 864e5) {
    const d = istDay(new Date(t));
    if (new Date(`${d}T12:00:00Z`).getUTCDay() !== 0 || !out.length) out.push(d);
  }
  return out;
}

export default function Calls({ data }: { data: Data }) {
  const { id } = useRoute();
  const open = data.calls.find((c) => c.id === id);
  const live = data.calls.filter((c) => c.status !== "cancelled");
  const blocked = (day: string, slot: string) => data.blocks.some((b) => b.day === day && b.slot === slot);
  const list = [...data.calls].sort((a, b) => {
    const rank = (c: Call) => (c.status === "pending" ? 0 : c.status === "confirmed" ? 1 : 2);
    return rank(a) - rank(b) || (rank(a) === 2 ? b.starts_at.localeCompare(a.starts_at) : a.starts_at.localeCompare(b.starts_at));
  });

  return (
    <>
      <Title sub="All times are India time. Click an open time to block it on the website.">Calls</Title>

      <div className="panel mb-6 overflow-x-auto">
        <table className="w-full min-w-[720px] table-fixed text-[13.5px]">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="w-[112px] px-4 py-3 font-normal">Day</th>
              {SLOTS.map(([s]) => <th key={s} className="px-1.5 py-3 font-normal">{s}</th>)}
              <th className="w-[108px]" aria-label="Whole day" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {days().map((day) => {
              const off = blocked(day, "");
              return (
                <tr key={day}>
                  <th className="whitespace-nowrap px-4 py-2 text-left font-medium">{niceDay(`${day}T12:00:00+05:30`)}</th>
                  {SLOTS.map(([slot, hm]) => {
                    const at = +new Date(`${day}T${hm}:00+05:30`);
                    const call = live.find((c) => Math.abs(+new Date(c.starts_at) - at) < 18e5);
                    if (call)
                      return (
                        <td key={slot} className="p-1.5">
                          <a href={`#/calls/${call.id}`} className={cn("block truncate rounded-lg px-2.5 py-2 font-medium", call.status === "pending" ? "bg-amber-100 text-amber-950" : call.status === "done" ? "bg-emerald-100 text-emerald-950" : "bg-cobalt text-white")}>
                            {call.name}
                          </a>
                        </td>
                      );
                    const past = at < Date.now();
                    const shut = off || blocked(day, slot);
                    return (
                      <td key={slot} className="p-1.5">
                        <button
                          disabled={past || off}
                          aria-pressed={shut}
                          aria-label={`${slot}: ${shut ? "blocked" : "open"}`}
                          onClick={() => toggleBlock(day, slot)}
                          className={cn("block w-full rounded-lg px-2.5 py-2 text-left disabled:cursor-default", past ? "text-ink/30" : shut ? "blocked text-muted" : "text-muted ring-1 ring-line hover:ring-cobalt/40")}
                        >
                          {past ? "Past" : shut ? "Blocked" : "Open"}
                        </button>
                      </td>
                    );
                  })}
                  <td className="px-3 text-right">
                    <button className="text-[13px] text-cobalt-light hover:underline" onClick={() => toggleBlock(day, "")}>{off ? "Open day" : "Block day"}</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="panel divide-y divide-line overflow-hidden">
        {list.map((c) => (
          <a key={c.id} href={`#/calls/${c.id}`} className="grid grid-cols-[1fr_auto] items-center gap-4 px-5 py-3.5 hover:bg-cobalt/[0.03] sm:grid-cols-[1fr_190px_110px]">
            <span className="min-w-0">
              <span className="block truncate text-[15px]">{c.name}</span>
              <span className="block truncate text-[13.5px] text-muted">{c.topic || c.format}<span className="sm:hidden"> · {niceDay(c.starts_at)}, {time(c.starts_at)}</span></span>
            </span>
            <span className="hidden text-[14px] sm:block">{niceDay(c.starts_at)}, {time(c.starts_at)}</span>
            <Chip options={CALL} value={c.status} />
          </a>
        ))}
        {!list.length && <Empty>No calls yet. Requests from the booking form will show up here.</Empty>}
      </div>

      {open && <Details key={open.id} call={open} />}
    </>
  );
}

function Details({ call: c }: { call: Call }) {
  const [when, setWhen] = useState(toInput(c.starts_at));
  const moved = when && when !== toInput(c.starts_at);

  return (
    <Drawer title={c.name} sub={`Asked ${ago(c.created_at)}`} onClose={() => go("calls")}>
      <div className="rounded-[14px] bg-cobalt p-5 text-white">
        <p className="text-[24px] font-medium leading-tight tracking-tight">{niceDay(c.starts_at)}, {time(c.starts_at)}</p>
        <p className="mt-1 text-[14px] text-white/75">{c.format}, 30 minutes</p>
      </div>
      {(c.status === "pending" || c.status === "confirmed") && (
        <div>
          <a className="key key-blue w-full" target="_blank" rel="noopener noreferrer" href={invite(c)} onClick={() => c.status === "pending" && void update("calls", c.id, { status: "confirmed" })}>
            {c.status === "pending" ? "Confirm and open the invite" : "Open the invite again"}
          </a>
          <p className="mt-3 text-[13px] text-muted">Opens Google Calendar with everything filled in. {c.format === "Google Meet" ? "Add the Meet link there and save" : "Save it there"} to send it to {c.name.split(" ")[0]}.</p>
        </div>
      )}
      <Facts rows={[["Email", <Copyable text={c.email} />], ["Phone", c.phone && <a className="text-cobalt-light hover:underline" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a>], ["Topic", c.topic]]} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Status">
          <select className="field" value={c.status} onChange={(e) => update("calls", c.id, { status: e.target.value })}>
            {CALL.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
        <Field label="Move to (India time)">
          <input type="datetime-local" className="field" value={when} onChange={(e) => setWhen(e.target.value)} />
        </Field>
      </div>
      {moved && (
        <button
          className="key w-full"
          onClick={async () => {
            if (await update("calls", c.id, { starts_at: fromInput(when) })) toast("Call moved. Send a new invite so they know.");
            else setWhen(toInput(c.starts_at));
          }}
        >
          Move the call
        </button>
      )}
      <Notes value={c.notes} onSave={(notes) => update("calls", c.id, { notes })} />
      <Confirm label="Delete call" sure="Click again to delete for good" onYes={() => { void destroy("calls", c.id); go("calls"); }} />
    </Drawer>
  );
}
