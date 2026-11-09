// Who may reply in a shared conversation with the memory, proven with a real second person (jgwill/Miadi#690).
//   ADMIN_TOKEN=… BASE=http://127.0.0.1:3335 node reply-rights.mjs
// Uses the "Memory probe" fixture and a circle opened and removed here. The holder is the admin running it.
// It also proves, for a reader who is not the asker, that a quote from a circle they do not sit in leaves no trace in the JSON.
import { honchoIdFor, sessionIdForCeremony } from "@medicine-wheel/honcho";

const BASE = (process.env.BASE ?? "http://127.0.0.1:3335").replace(/\/+$/, "");
const ADMIN = process.env.ADMIN_TOKEN;
const WHEEL = (process.env.MIADI_CHRONICLE_MW_URL ?? "http://127.0.0.1:8040").replace(/\/+$/, "");
const HONCHO = process.env.HONCHO_URL ?? "https://honcho.tail3b11eb.ts.net";
const WORKSPACE = process.env.HONCHO_WORKSPACE_ID ?? "medicine-wheel";
if (!ADMIN) throw new Error("ADMIN_TOKEN required");
const PROBE_NAME = "Memory probe";
const stamp = Date.now().toString(36);
const made = { person: null, circle: null, ceremony: null, conversations: new Set(), diary: [] };
let fails = 0;
const ok = (label, cond, got = "") => {
  console.log(`  ${cond ? "ok  " : "FAIL"} ${label}${got !== "" ? ` (${got})` : ""}`);
  if (!cond) fails++;
};
async function call(method, path, token, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 300) }; }
  return { status: res.status, data, text };
}
const enc = encodeURIComponent;
const grants = (list) => call("PATCH", `/api/identity/people/${enc(made.person)}`, ADMIN, { grants: list });
const ask = (token, body) => call("POST", `/api/ceremony/${enc(made.ceremony)}/memory`, token, body);
const read = (token, id) => call("GET", `/api/circles/memory/conversations/${enc(id)}?ceremony=${enc(made.ceremony)}`, token);
const seat = async (role) => {
  await call("DELETE", `/api/circles/${enc(made.circle)}/members?person_id=${enc(made.person)}`, ADMIN).catch(() => {});
  await call("DELETE", `/api/circles/${enc(made.circle)}/members/${enc(made.person)}`, ADMIN).catch(() => {});
  return call("POST", `/api/circles/${enc(made.circle)}/members`, ADMIN, { person_id: made.person, role });
};

try {
  console.log(`reply rights ${stamp} on ${BASE}`);
  const people = await call("GET", "/api/identity/people", ADMIN);
  const known = (people.data?.people ?? []).find((p) => p.name === PROBE_NAME);
  if (!known) throw new Error("no Memory probe fixture");
  made.person = known.id;
  const back = await call("PATCH", `/api/identity/people/${enc(known.id)}`, ADMIN, { status: "active", grants: [] });
  const issued = await call("POST", `/api/identity/people/${enc(known.id)}/tokens`, ADMIN, { label: `reply rights probe ${stamp}` });
  const PROBE = issued.data?.token;
  ok("the probe is active, with no grants, and has a token", back.status === 200 && !!PROBE, `${back.status}/${issued.status}`);

  const circle = await call("POST", "/api/circles", ADMIN, { name: `Reply rights circle ${stamp}`, intention: "Opened and removed by .mia/memory-conversations-261107/reply-rights.mjs (jgwill/Miadi#690).", circle_type: "one_time" });
  made.circle = circle.data?.circle?.id;
  ok("a circle opens, its opener the facilitator", !!made.circle, circle.status);
  ok("the probe is seated as a member", [200, 201].includes((await seat("member")).status));
  const opened = await call("POST", `/api/circles/${enc(made.circle)}/ceremonies`, ADMIN, { type: "talking_circle", direction: "east", intentions: [`Reply rights ${stamp}`] });
  made.ceremony = opened.data?.ceremony?.id;
  ok("a talking circle opens", !!made.ceremony, opened.status);
  const w = await call("POST", `/api/ceremony/${enc(made.ceremony)}/diary`, ADMIN, { phase: "nindokendaan", entryType: "observation", content: `The reply rights lantern ${stamp} is painted teal.` });
  if (w.data?.entry?.id) made.diary.push(w.data.entry.id);

  // The holder asks across all their circles, then shares it here.
  const first = await ask(ADMIN, { question: "What did Guillaume say a cycle of work does instead of closing?", scope: "mine" });
  const conv = first.data?.conversation?.id;
  if (conv) made.conversations.add(conv);
  ok("the holder opens a conversation across all their circles", first.status === 200 && !!conv, `${first.status} ${first.data?.error ?? ""}`);
  const holderQuotes = (first.data?.sources ?? []).map((s) => s.content).filter(Boolean);
  ok("the holder sees quotes in it", holderQuotes.length > 0, holderQuotes.length);

  const priv = await read(PROBE, conv);
  ok("shared nowhere, another person cannot read it", priv.status === 404, priv.status);
  const shared = await call("PATCH", `/api/circles/memory/conversations/${enc(conv)}?ceremony=${enc(made.ceremony)}`, ADMIN, { shared_in: made.ceremony });
  ok("the holder shares it in the ceremony", shared.data?.shared_in === made.ceremony, shared.status);

  // A reader with no right.
  const asReader = await read(PROBE, conv);
  ok("a seated reader reads it", asReader.status === 200, asReader.status);
  ok("the door says they may not reply, and why", asReader.data?.can?.reply === false && /permission an admin gives/.test(asReader.data?.can?.reply_refused ?? ""), asReader.data?.can?.reply_refused);
  const views = asReader.data?.turns?.[0]?.view?.sources ?? [];
  const hidden = views.filter((s) => s.hidden);
  ok("quotes from circles the reader does not sit in are hidden", hidden.length > 0 && hidden.every((s) => !s.content && !s.speaker), `${hidden.length} of ${views.length}`);
  const leaked = holderQuotes.filter((q) => q.length > 30 && asReader.text.includes(q.slice(0, 30)));
  const shownQuotes = views.filter((s) => !s.hidden).map((s) => s.content);
  const trueLeaks = leaked.filter((q) => !shownQuotes.some((v) => v.includes(q.slice(0, 30))));
  ok("no hidden quote travels in the reader's JSON", trueLeaks.length === 0, `${trueLeaks.length} leaked`);
  ok("the wheel's raw sources and the asker's prompt are not sent", !asReader.data.turns.some((t) => "sources" in t || "prompt" in t));
  const refused = await ask(PROBE, { conversation: conv, question: "May I reply?" });
  ok("with no right, a reply is refused", refused.status === 403, `${refused.status} ${refused.data?.error ?? ""}`);
  const noStart = await ask(PROBE, { question: "May I start one?", scope: "ceremony" });
  ok("with no right, starting one is refused", noStart.status === 403, noStart.status);
  ok("nor can they rename it", (await call("PATCH", `/api/circles/memory/conversations/${enc(conv)}`, PROBE, { title: "mine now" })).status === 403);
  ok("nor delete it", (await call("DELETE", `/api/circles/memory/conversations/${enc(conv)}`, PROBE)).status === 403);

  // The permission to reply.
  ok("the admin gives reply_shared_memory", (await grants(["reply_shared_memory"])).status === 200);
  const viaGrant = await ask(PROBE, { conversation: conv, question: "In one sentence, what is the lantern painted?" });
  ok("with reply_shared_memory, a reply lands, named for its asker", viaGrant.status === 200 && viaGrant.data?.turn?.asked_by === made.person, `${viaGrant.status} ${viaGrant.data?.error ?? ""}`);
  const stillNoStart = await ask(PROBE, { question: "May I start one now?", scope: "ceremony" });
  ok("reply_shared_memory does not start a conversation", stillNoStart.status === 403, stillNoStart.status);
  await grants([]);
  ok("the grant taken back, the reply is refused again", (await ask(PROBE, { conversation: conv, question: "Again?" })).status === 403);

  // The facilitator.
  ok("the probe is seated as a facilitator", [200, 201].includes((await seat("facilitator")).status));
  const asFacilitator = await read(PROBE, conv);
  ok("the door says a facilitator may reply", asFacilitator.data?.can?.reply === true, asFacilitator.data?.can?.reply);
  const viaSeat = await ask(PROBE, { conversation: conv, question: "As facilitator: what colour is the lantern?" });
  ok("a facilitator replies with no permission", viaSeat.status === 200, `${viaSeat.status} ${viaSeat.data?.error ?? ""}`);
  ok("a facilitator still does not start one without ask_memory", (await ask(PROBE, { question: "Start?", scope: "ceremony" })).status === 403);
  await seat("member");
  ok("back to a member, the reply is refused", (await ask(PROBE, { conversation: conv, question: "And now?" })).status === 403);

  // The one who shared their own.
  await grants(["ask_memory"]);
  const own = await ask(PROBE, { question: "What colour is the lantern?", scope: "ceremony" });
  const ownId = own.data?.conversation?.id;
  if (ownId) made.conversations.add(ownId);
  ok("with ask_memory the probe opens its own", own.status === 200 && !!ownId, own.status);
  ok("and shares it here", (await call("PATCH", `/api/circles/memory/conversations/${enc(ownId)}?ceremony=${enc(made.ceremony)}`, PROBE, { shared_in: made.ceremony })).data?.shared_in === made.ceremony);
  await grants([]);
  const ownReply = await ask(PROBE, { conversation: ownId, question: "Say it again in five words." });
  ok("with every permission gone, the one who shared it still replies to their own", ownReply.status === 200, `${ownReply.status} ${ownReply.data?.error ?? ""}`);
  await call("PATCH", `/api/circles/memory/conversations/${enc(ownId)}?ceremony=${enc(made.ceremony)}`, PROBE, { shared_in: null });
  ok("unshared again, their private one needs ask_memory", (await ask(PROBE, { conversation: ownId, question: "Still?" })).status === 403);
} catch (e) {
  console.log(`  FAIL ${e.message}`);
  fails++;
} finally {
  console.log("cleanup");
  for (const id of made.conversations) {
    await call("PATCH", `/api/circles/memory/conversations/${enc(id)}`, ADMIN, { shared_in: null }).catch(() => {});
    const d = await fetch(`${WHEEL}/api/memory/conversations/${enc(id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ shared_in: null }) }).then(() => fetch(`${WHEEL}/api/memory/conversations/${enc(id)}`, { method: "DELETE" }));
    console.log(`  conversation removed ${d.status}`);
  }
  for (const id of made.diary) await fetch(`${WHEEL}/api/diary/${enc(id)}`, { method: "DELETE" }).catch(() => {});
  if (made.ceremony) {
    console.log(`  ceremony removed ${(await fetch(`${WHEEL}/api/ceremonies/${enc(made.ceremony)}`, { method: "DELETE" })).status}`);
    await fetch(`${HONCHO}/v3/workspaces/${WORKSPACE}/sessions/${sessionIdForCeremony({ id: made.ceremony })}`, { method: "DELETE" }).catch(() => {});
  }
  if (made.circle) console.log(`  circle removed ${(await call("DELETE", `/api/circles/${enc(made.circle)}`, ADMIN)).status}`);
  if (made.person) {
    try {
      const res = await fetch(`${HONCHO}/v3/workspaces/${WORKSPACE}/conclusions/list?size=100`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ filters: { observed_id: honchoIdFor(made.person) } }) });
      for (const c of res.ok ? ((await res.json()).items ?? []) : []) await fetch(`${HONCHO}/v3/workspaces/${WORKSPACE}/conclusions/${c.id}`, { method: "DELETE" });
    } catch { /* the fixture's conclusions are its own */ }
    console.log(`  probe deactivated ${(await call("PATCH", `/api/identity/people/${enc(made.person)}`, ADMIN, { grants: [], status: "deactivated" })).status}`);
  }
  console.log(fails ? `FAIL (${fails})` : "PASS");
  process.exitCode = fails ? 1 : 0;
}
