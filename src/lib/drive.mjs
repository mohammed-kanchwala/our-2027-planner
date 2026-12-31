// Sending a file from a note to Google Drive. Google's drive.file permission covers only the files this app
// adds, so it can't see or change anything else in the Drive.
export const SCOPE = "https://www.googleapis.com/auth/drive.file";
export const HOME = "2027 planner"; // the folder everything goes in
const API = "https://www.googleapis.com";

/** A client ID, tidied, or a reason it isn't one. */
export function readClient(text) {
  const t = text.trim();
  if (/^GOCSPX-/.test(t)) throw new Error("That’s the client secret. The planner doesn’t need it, so don’t paste it anywhere. Copy the client ID above it.");
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(t)) throw new Error("That isn’t a client ID. It ends in .apps.googleusercontent.com.");
  return t;
}
export const signInUrl = ({ client, back, state }) => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: client, redirect_uri: back, response_type: "token", scope: SCOPE, state })}`;

/** What Google sent back, once it matches what was asked: a pass that lasts about an hour. */
export function readAnswer(answer, state, now = Date.now()) {
  if (!state || answer?.state !== state) return null; // not the sign-in this page started
  if (answer.error || !answer.access_token) throw new Error(answer.error === "access_denied" ? "Google wasn’t given permission, so nothing was saved." : "Google sign-in didn’t finish. Try again.");
  if (!(answer.scope ?? SCOPE).split(" ").includes(SCOPE)) throw new Error("Google sign-in worked, but saving files wasn’t ticked. Try again and tick it.");
  return { token: answer.access_token, until: now + (Number(answer.expires_in) || 3600) * 1000 - 60000 };
}

export class DriveError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
async function call(fetchFn, url, token, { headers, ...rest } = {}) {
  let r;
  try { r = await fetchFn(url, { ...rest, headers: { ...(token && { Authorization: `Bearer ${token}` }), ...headers } }); } catch { throw new DriveError("offline", "Can’t reach Google Drive. Check the connection and try again."); }
  if (r.ok) return r;
  if (r.status === 401) throw new DriveError("again", "Google needs you to sign in again.");
  const why = await r.text().catch(() => "");
  if (/accessNotConfigured|SERVICE_DISABLED/.test(why)) throw new DriveError("off", "The Google Drive API isn’t turned on yet. That’s step 2 of the Google Drive steps in Settings.");
  if (/storageQuotaExceeded/.test(why)) throw new DriveError("full", "Your Google Drive is full.");
  throw new DriveError("google", `Google Drive returned an error (${r.status}). Try again.`);
}
const json = (body) => ({ method: "POST", headers: { "Content-Type": "application/json; charset=UTF-8" }, body: JSON.stringify(body) });
const FOLDER = "application/vnd.google-apps.folder";

/** The planner's folder, made the first time and again if it was binned. */
export async function home(token, fetchFn = (...a) => fetch(...a)) {
  const q = `name = '${HOME}' and mimeType = '${FOLDER}' and trashed = false`;
  const found = await (await call(fetchFn, `${API}/drive/v3/files?${new URLSearchParams({ q, fields: "files(id)", orderBy: "createdTime", pageSize: "1" })}`, token)).json();
  return found.files?.[0]?.id ?? (await (await call(fetchFn, `${API}/drive/v3/files?fields=id`, token, json({ name: HOME, mimeType: FOLDER }))).json()).id;
}
/** Add one file, whole and at full size. Returns its id. */
export async function upload(token, folder, file, fetchFn = (...a) => fetch(...a)) {
  const type = file.type || "application/octet-stream";
  const start = json({ name: file.name, parents: [folder] });
  const r = await call(fetchFn, `${API}/upload/drive/v3/files?uploadType=resumable&fields=id`, token, { ...start, headers: { ...start.headers, "X-Upload-Content-Type": type } });
  const to = r.headers.get("Location");
  if (!to?.startsWith(`${API}/upload/`)) throw new DriveError("google", "Google Drive didn’t accept the file. Try again.");
  const { id } = await (await call(fetchFn, to, null, { method: "PUT", headers: { "Content-Type": type }, body: file })).json();
  if (!id) throw new DriveError("google", "Google Drive didn’t confirm the file. Look in the 2027 planner folder before trying again.");
  return id;
}
export const driveLink = (name, id) => `[${name.replace(/[[\]\\`*_<>~|\n\r]+/g, " ").replace(/\s+/g, " ").trim() || "File"}](https://drive.google.com/file/d/${id}/view)`;
