import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, X } from "lucide-react";
import { cn } from "./lib";

/** The iM mark, drawn from the same pixels as the logo. */
const IM = ["..XX............", "XXXX............", "XX..............", "................", "...............X", "..XXX.........XX", "XXXXXX.......XXX", "XXXXXXX.....XXXX", "XXXXXXXX...XXXXX", "XXXX.XXXX.XXXXXX", "XXXX..XXXXXXXXXX", "XXXX...XXXXXXXXX", "XXXX....XXX.oXXX", "XXXX.....X..oXXX", ...Array(5).fill("XXXX........oXXX")];
export function Mark({ className }: { className?: string }) {
  const path = (c: string) => IM.map((row, y) => [...row.matchAll(new RegExp(`${c}+`, "g"))].map((m) => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`).join("")).join("");
  return (
    <svg viewBox="0 0 16 19" className={className} fill="currentColor" shapeRendering="crispEdges" aria-hidden>
      <path d={path("X")} />
      <path d={path("o")} opacity={0.45} />
    </svg>
  );
}

export interface Option { value: string; label: string; color: string }
export const LEAD: Option[] = [
  { value: "new", label: "New", color: "#2a3fd6" },
  { value: "contacted", label: "Contacted", color: "#0891b2" },
  { value: "proposal", label: "Proposal sent", color: "#d97706" },
  { value: "won", label: "Won", color: "#059669" },
  { value: "lost", label: "Lost", color: "#94a3b8" },
];
export const APPLICATION: Option[] = [
  { value: "new", label: "New", color: "#2a3fd6" },
  { value: "shortlist", label: "Shortlist", color: "#0891b2" },
  { value: "interview", label: "Interview", color: "#d97706" },
  { value: "hired", label: "Hired", color: "#059669" },
  { value: "rejected", label: "Rejected", color: "#94a3b8" },
];
export const CALL: Option[] = [
  { value: "pending", label: "To confirm", color: "#d97706" },
  { value: "confirmed", label: "Confirmed", color: "#2a3fd6" },
  { value: "done", label: "Done", color: "#059669" },
  { value: "cancelled", label: "Cancelled", color: "#94a3b8" },
];

export function Chip({ options, value }: { options: Option[]; value: string }) {
  const o = options.find((x) => x.value === value) ?? options[0];
  return (
    <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-[13px]">
      <span className="size-2" style={{ background: o.color }} />
      {o.label}
    </span>
  );
}

export function Title({ children, sub, right }: { children: ReactNode; sub?: string; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[30px] font-medium leading-tight tracking-tight">{children}</h1>
        {sub && <p className="mt-1 text-[14.5px] text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-[13px] font-medium">{label}</span>
      {children}
    </label>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="px-5 py-10 text-center text-[14.5px] text-muted">{children}</p>;

/** Details panel. Esc, the X and a click outside all close it. */
export function Drawer({ title, sub, onClose, children }: { title: string; sub?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="drawer" aria-label={title} onClose={onClose} onMouseDown={(e) => e.target === ref.current && ref.current?.close()}>
      <div className="flex min-h-full flex-col">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-white px-6 py-5">
          <div className="min-w-0">
            <h2 className="break-words text-[22px] font-medium leading-tight tracking-tight">{title}</h2>
            {sub && <p className="mt-1 text-[13.5px] text-muted">{sub}</p>}
          </div>
          <button className="key key-sm !px-2" aria-label="Close" onClick={() => ref.current?.close()}>
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 space-y-6 px-6 py-6">{children}</div>
      </div>
    </dialog>
  );
}

export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[92px_1fr] gap-x-4 gap-y-2.5 text-[14.5px]">
      {rows.filter(([, v]) => v).map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Saves by itself shortly after you stop typing, and when you leave. */
export function Notes({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [text, setText] = useState(value);
  const last = useRef({ text: value, saved: value, onSave });
  last.current.text = text;
  last.current.onSave = onSave;
  const flush = () => {
    const l = last.current;
    if (l.text === l.saved) return;
    l.saved = l.text;
    l.onSave(l.text);
  };
  useEffect(() => {
    const t = window.setTimeout(flush, 800);
    return () => window.clearTimeout(t);
  }, [text]);
  useEffect(() => flush, []);
  return (
    <Field label="Notes (only the team sees these)">
      <textarea className="field min-h-[110px] resize-y" value={text} onChange={(e) => setText(e.target.value)} onBlur={flush} placeholder="Add anything worth remembering" />
    </Field>
  );
}

export function Copyable({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex max-w-full items-center gap-1.5 text-left hover:text-cobalt-light"
      title="Copy"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        window.setTimeout(() => setDone(false), 1500);
      }}
    >
      <span className="min-w-0 break-all">{text}</span>
      {done ? <Check className="size-3.5 shrink-0 text-emerald-600" /> : <Copy className="size-3.5 shrink-0 opacity-50" />}
    </button>
  );
}

/** Asks once more on the button itself instead of opening a browser popup. */
export function Confirm({ label, sure, onYes, className }: { label: string; sure: string; onYes: () => void; className?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 3500);
    return () => window.clearTimeout(t);
  }, [armed]);
  return (
    <button type="button" className={cn("text-[13.5px] text-red-700 underline-offset-4 hover:underline", armed && "font-medium underline", className)} onClick={() => (armed ? onYes() : setArmed(true))}>
      {armed ? sure : label}
    </button>
  );
}
