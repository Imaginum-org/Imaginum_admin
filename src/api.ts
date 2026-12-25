/**
 * A tiny Supabase client: just fetch, no SDK. The browser talks straight to the
 * database in Mumbai, so there is no server in between to slow things down.
 * The key is public by design; access rules live in the database.
 */
const URL = "https://zhuunlpxoxqvtaucjgsl.supabase.co";
const KEY = "sb_publishable_FQ3tRDZwnkRNWgU2unil-g_vUJREcN8";
const STORE = "imaginum.admin.session";

interface Session {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

const read = (): Session | null => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "null");
  } catch {
    return null;
  }
};
const save = (s: Session) =>
  localStorage.setItem(STORE, JSON.stringify({ access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at }));

export const hasSession = () => !!read();
export const clearSession = () => localStorage.removeItem(STORE);

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function send(path: string, init: RequestInit & { token?: string } = {}) {
  let res: Response;
  try {
    res = await fetch(URL + path, {
      ...init,
      headers: { apikey: KEY, "Content-Type": "application/json", ...(init.token && { Authorization: `Bearer ${init.token}` }), ...init.headers },
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection.", 0);
  }
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (body?.code === "23505") throw new ApiError(path.includes("/calls") ? "There is already a call at that time." : "That already exists.", res.status);
  if (!res.ok) throw new ApiError(body?.error_description ?? body?.msg ?? body?.message ?? body?.error ?? "Something went wrong.", res.status);
  return body;
}

let refreshing: Promise<string> | null = null;

/** A valid access token, renewed a minute before it runs out. */
function token(): Promise<string> {
  const s = read();
  if (!s) return Promise.reject(new ApiError("Please log in again.", 401));
  if (s.expires_at * 1000 - Date.now() > 60_000) return Promise.resolve(s.access_token);
  refreshing ??= send("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: JSON.stringify({ refresh_token: s.refresh_token }) })
    .then((next: Session) => {
      save(next);
      return next.access_token;
    })
    .catch((e: ApiError) => {
      // Offline is not a logout: only a rejected session is
      throw e.status === 0 || e.status >= 500 ? e : new ApiError("Please log in again.", 401);
    })
    .finally(() => (refreshing = null));
  return refreshing;
}

const call = async (path: string, init: RequestInit = {}) => send(path, { ...init, token: await token() });

export async function signIn(username: string, password: string) {
  const email = `${username.trim().toLowerCase()}@users.imaginum.in`;
  save(await send("/auth/v1/token?grant_type=password", { method: "POST", body: JSON.stringify({ email, password }) }));
}

export async function signOut() {
  const s = read();
  clearSession();
  if (s) await send("/auth/v1/logout?scope=local", { method: "POST", token: s.access_token }).catch(() => {});
}

export const changePassword = (password: string) => call("/auth/v1/user", { method: "PUT", body: JSON.stringify({ password }) });

const quiet = { Prefer: "return=minimal" };
const where = (match: Record<string, string>) =>
  Object.entries(match)
    .map(([k, v]) => `${k}=eq.${encodeURIComponent(v)}`)
    .join("&");

export const rpc = (name: string) => call(`/rest/v1/rpc/${name}`, { method: "POST", body: "{}" });
export const patch = (table: string, match: Record<string, string>, body: object) =>
  call(`/rest/v1/${table}?${where(match)}`, { method: "PATCH", headers: quiet, body: JSON.stringify(body) });
export const insert = (table: string, body: object) => call(`/rest/v1/${table}`, { method: "POST", headers: quiet, body: JSON.stringify(body) });
export const remove = (table: string, match: Record<string, string>) => call(`/rest/v1/${table}?${where(match)}`, { method: "DELETE", headers: quiet });
/** Creating logins and resetting passwords runs in the `people` edge function. */
export const people = (body: object) => call("/functions/v1/people", { method: "POST", body: JSON.stringify(body) });
