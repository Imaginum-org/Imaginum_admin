import { useSyncExternalStore } from "react";
import { ApiError, clearSession, hasSession, insert, patch, remove, rpc, signOut } from "./api";

export type Kind = "admin" | "team" | "client";
export interface Person { id: string; username: string; name: string; kind: Kind; created_at: string }
export interface Lead { id: string; created_at: string; name: string; email: string; company: string; service: string; timeline: string; message: string; status: string; owner: string | null; notes: string }
export interface Call { id: string; created_at: string; name: string; email: string; phone: string; topic: string; format: string; starts_at: string; status: string; notes: string }
export interface Application { id: string; created_at: string; name: string; email: string; role: string; college: string; portfolio: string; resume: string; message: string; status: string; notes: string }
export interface Block { day: string; slot: string }
export interface Milestone { title: string; state: "done" | "active" | "next"; note?: string }
export interface Update { title: string; body: string; date?: string }
export interface Project {
  slug: string; name: string; client: string; status: string; phase: string; summary: string;
  milestones: Milestone[]; updates: Update[]; links: { label: string; href: string }[]; sort: number;
}
export interface Access { project: string; person: string }

export interface Data {
  me: Person;
  people: Person[];
  leads: Lead[];
  calls: Call[];
  applications: Application[];
  blocks: Block[];
  projects: Project[];
  access: Access[];
}

interface State { data: Data | null; loggedIn: boolean; offline: boolean; toast: { text: string; bad?: boolean; id: number } | null }

/**
 * Everything lives in memory and in this browser, so pages open instantly.
 * Changes show right away and save in the background; if a save fails, the
 * change is undone and a message says so.
 */
const CACHE = "imaginum.admin.cache";
const cached = (): Data | null => {
  try {
    return JSON.parse(localStorage.getItem(CACHE) ?? "null");
  } catch {
    return null;
  }
};

const loggedIn = hasSession();
let state: State = { data: loggedIn ? cached() : null, loggedIn, offline: false, toast: null };
const subs = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  subs.forEach((f) => f());
};
export const useStore = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
  );

let cacheTimer = 0;
const setData = (fn: (d: Data) => Data) => {
  if (!state.data) return;
  set({ data: fn(state.data) });
  window.clearTimeout(cacheTimer);
  cacheTimer = window.setTimeout(() => {
    try {
      if (state.data) localStorage.setItem(CACHE, JSON.stringify(state.data));
    } catch {
      /* storage full: the panel still works, it just loads fresh next time */
    }
  }, 300);
};

export function toast(text: string, bad = false) {
  const id = Date.now();
  set({ toast: { text, bad, id } });
  window.setTimeout(() => state.toast?.id === id && set({ toast: null }), bad ? 5000 : 2200);
}

function forget() {
  window.clearTimeout(cacheTimer);
  clearSession();
  localStorage.removeItem(CACHE);
  set({ data: null, loggedIn: false, toast: null });
}
export function logout() {
  void signOut();
  forget();
}

function fail(e: unknown) {
  const err = e as ApiError;
  if (err.status === 401) forget();
  else toast(err.message ?? "Something went wrong.", true);
}

/* Loading ----------------------------------------------------------------- */

let writes = 0;
let saving = 0;
let loadedAt = 0;

/** One request brings everything. Returns false when this login isn't for the team. */
export async function load(): Promise<boolean> {
  const before = writes;
  const data = (await rpc("admin_load")) as Data;
  if (!data.me || data.me.kind === "client") {
    logout();
    return false;
  }
  loadedAt = Date.now();
  // Never overwrite an edit that was made while this was loading
  if (writes === before && saving === 0) {
    if (!state.data) state = { ...state, data };
    setData(() => data);
  }
  if (!state.loggedIn || state.offline) set({ loggedIn: true, offline: false });
  return true;
}

export async function refresh(olderThan = 0) {
  if (!state.loggedIn || Date.now() - loadedAt < olderThan) return;
  try {
    await load();
  } catch (e) {
    if ((e as ApiError).status === 401) forget();
    else set({ offline: true });
  }
}

export function startSync() {
  void refresh();
  window.setInterval(() => document.visibilityState === "visible" && void refresh(), 60_000);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && void refresh(15_000));
}

/* Changes ----------------------------------------------------------------- */

async function write(apply: (d: Data) => Data, request: () => Promise<unknown>, undo: (d: Data) => Data) {
  writes++;
  saving++;
  setData(apply);
  try {
    await request();
    return true;
  } catch (e) {
    setData(undo);
    fail(e);
    return false;
  } finally {
    saving--;
  }
}

type Rows = { leads: Lead; calls: Call; applications: Application; people: Person };

export function update<T extends keyof Rows>(table: T, id: string, change: Partial<Rows[T]>) {
  const row = (state.data![table] as Rows[T][]).find((r) => r.id === id);
  if (!row) return Promise.resolve(false);
  const old = Object.fromEntries(Object.keys(change).map((k) => [k, row[k as keyof Rows[T]]]));
  const merge = (c: object) => (d: Data) => ({ ...d, [table]: (d[table] as Rows[T][]).map((r) => (r.id === id ? { ...r, ...c } : r)) });
  return write(merge(change), () => patch(table, { id }, change), merge(old));
}

export function destroy(table: "leads" | "calls" | "applications", id: string) {
  const row = (state.data![table] as { id: string }[]).find((r) => r.id === id);
  return write(
    (d) => ({ ...d, [table]: (d[table] as { id: string }[]).filter((r) => r.id !== id) }),
    () => remove(table, { id }),
    (d) => ({ ...d, [table]: [row, ...(d[table] as { id: string }[])] }),
  );
}

export function toggleBlock(day: string, slot: string) {
  const on = (d: Data) => ({ ...d, blocks: [...d.blocks, { day, slot }] });
  const off = (d: Data) => ({ ...d, blocks: d.blocks.filter((b) => !(b.day === day && b.slot === slot)) });
  const isOn = state.data!.blocks.some((b) => b.day === day && b.slot === slot);
  return isOn ? write(off, () => remove("blocks", { day, slot }), on) : write(on, () => insert("blocks", { day, slot }), off);
}

export function toggleAccess(project: string, person: string) {
  const on = (d: Data) => ({ ...d, access: [...d.access, { project, person }] });
  const off = (d: Data) => ({ ...d, access: d.access.filter((a) => !(a.project === project && a.person === person)) });
  const isOn = state.data!.access.some((a) => a.project === project && a.person === person);
  return isOn ? write(off, () => remove("project_people", { project, person }), on) : write(on, () => insert("project_people", { project, person }), off);
}

export function saveProject(p: Project, isNew: boolean) {
  const old = state.data!.projects;
  const { slug, ...rest } = p;
  return write(
    (d) => ({ ...d, projects: isNew ? [...d.projects, p] : d.projects.map((x) => (x.slug === slug ? p : x)) }),
    () => (isNew ? insert("projects", p) : patch("projects", { slug }, { ...rest, updated_at: new Date().toISOString() })),
    (d) => ({ ...d, projects: old }),
  );
}

export function deleteProject(slug: string) {
  const old = state.data!.projects;
  return write(
    (d) => ({ ...d, projects: d.projects.filter((p) => p.slug !== slug) }),
    () => remove("projects", { slug }),
    (d) => ({ ...d, projects: old }),
  );
}
