// The decisions card's own script, run against a small DOM stand-in and a scripted host (jgwill/Miadi#924):
// a call the host gave up on, a decision still running, an expired token, a repeated click.
import test from "node:test";
import assert from "node:assert/strict";
import { DECISIONS_CARD_HTML } from "../dist/decisions.js";

const SCRIPT = DECISIONS_CARD_HTML.slice(DECISIONS_CARD_HTML.indexOf("<script>") + 8, DECISIONS_CARD_HTML.lastIndexOf("</script>"));

class El {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attrs = {};
    this.className = "";
    this.listeners = {};
    this.own = "";
    this.disabled = false;
    this.value = "";
  }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
  }
  appendChild(c) {
    this.children.push(c);
    return c;
  }
  addEventListener(t, f) {
    (this.listeners[t] ??= []).push(f);
  }
  focus() {}
  set textContent(v) {
    this.children = [];
    this.own = v == null ? "" : String(v);
  }
  get textContent() {
    return this.own + this.children.map((c) => c.textContent).join(" ");
  }
  click() {
    for (const f of this.listeners.click ?? []) f();
  }
  find(pred) {
    const out = [];
    const walk = (n) => {
      if (pred(n)) out.push(n);
      n.children.forEach(walk);
    };
    walk(this);
    return out;
  }
}

const REQ = "review_operation_request:00000000-0000-4000-8000-000000000924";
const APPROVAL_URL = `https://connector.example/approve/${encodeURIComponent(REQ)}`;
const awaiting = { stage: "awaiting_decision", label: "Awaiting a decision", lines: [] };
const running = { stage: "recording", label: "Approved, running", lines: ["Approved by Guillaume.", "Running it now. The outcome shows here when it finishes."] };
const completed = { stage: "completed", label: "Approved, done", lines: ["Approved by Guillaume.", "Outcome: done."], receipt_url: "https://reviews.example/review/2df86bf3" };

/** A card mounted with one awaiting request; `answers` scripts the host's callTool by tool name, in order. */
function mount(answers, over = {}, opts = {}) {
  const root = new El("main");
  const timers = [];
  const calls = [];
  const queues = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, [...v]]));
  const listeners = {};
  const window = {
    openai: {
      toolOutput: {
        decisions: [{ id: REQ, kind: "review_operation_request", kind_label: "Review operation", title: "Create a review", by: "Guillaume", created_at: "2026-11-04T13:06:49Z", consequence: "Approving calls the review service once: create.", approval_url: APPROVAL_URL, projection: awaiting , ...over }],
        can_decide_here: true,
      },
      toolResponseMetadata: opts.noToken ? {} : { "miadi/decisionTokens": { [REQ]: "1793000000.v1.mac" } },
      callTool(name, args) {
        calls.push({ name, args });
        const next = queues[name]?.shift();
        if (!next) return new Promise(() => {});
        return next.reject ? Promise.reject(new Error(next.reject)) : Promise.resolve({ structuredContent: next });
      },
    },
    addEventListener(type, f) {
      if (type === "openai:set_globals") listeners.openai_set_globals = f;
    },
  };
  const document = { getElementById: () => root, createElement: (t) => new El(t), createTextNode: (t) => Object.assign(new El("#text"), { own: String(t) }) };
  new Function("window", "document", "setTimeout", SCRIPT)(window, document, (f, ms) => timers.push({ f, ms }));
  const buttons = () => root.find((n) => n.tag === "button" && /^(Approve|Decline)$/.test(n.own));
  const text = () => root.textContent;
  const links = () => root.find((n) => n.tag === "a").map((a) => a.attrs.href);
  const settle = async () => {
    for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
  };
  const tick = async () => {
    const due = timers.splice(0);
    due.forEach((t) => t.f());
    await settle();
    return due.length;
  };
  const approve = async () => {
    root.find((n) => n.tag === "button" && n.own === "Approve")[0].click();
    await settle();
  };
  return { buttons, text, links, approve, tick, calls, timers, root, redraw: () => listeners.openai_set_globals?.() };
}

test("#924 card: a call the host gave up on offers no buttons, reads where the request stands, and follows it to its outcome", async () => {
  const c = mount({ decide_request: [{ reject: "Request timed out" }], get_run_result: [{ projection: running }, { projection: completed }] });
  assert.equal(c.buttons().length, 1 + 1, "Approve and Decline before the click");
  await c.approve();
  assert.equal(c.buttons().length, 0, "no second Approve while the first may be recording");
  assert.match(c.text(), /Approved, running/);
  assert.doesNotMatch(c.text(), /INVALID_ARGUMENT|Not recorded/);
  assert.deepEqual(c.calls.map((x) => x.name), ["decide_request", "get_run_result"]);
  assert.equal(await c.tick(), 1, "one follow-up read scheduled");
  assert.match(c.text(), /Approved, done/);
  assert.ok(c.links().includes(completed.receipt_url), "the review it produced");
  assert.equal(c.buttons().length, 0);
  assert.equal(await c.tick(), 0, "it stops reading once the outcome is in");
});

test("#924 card: a call lost before it reached the connector offers the decision again, and says nothing was decided", async () => {
  const c = mount({ decide_request: [{ reject: "network error" }], get_run_result: [{ projection: awaiting }] });
  await c.approve();
  assert.equal(c.buttons().length, 2);
  assert.match(c.text(), /Not recorded: network error\. Nothing was decided; decide again\./);
});

test("#924 card: a decision answered as still running is followed until its outcome", async () => {
  const c = mount({ decide_request: [{ recording: true, decision: "approved", projection: running }], get_run_result: [{ projection: running }, { projection: completed }] });
  await c.approve();
  assert.match(c.text(), /Approved, running/);
  assert.equal(c.buttons().length, 0);
  await c.tick();
  assert.match(c.text(), /Approved, running/, "still running at the first read");
  await c.tick();
  assert.match(c.text(), /Approved, done/);
});

test("#924 card: an expired token keeps the request open with its approval page, and a repeated click reads as already recorded", async () => {
  const expired = mount({
    decide_request: [{ error: "token_expired", message: "This card's decision token has expired; the request has not.", projection: awaiting, approval_url: APPROVAL_URL }],
  });
  await expired.approve();
  assert.match(expired.text(), /the request has not/);
  assert.equal(expired.buttons().length, 2, "still undecided");
  assert.ok(expired.links().includes(APPROVAL_URL), "its approval page is offered");

  const repeated = mount({ decide_request: [{ replayed: true, decision: "approved", projection: completed }] });
  await repeated.approve();
  assert.match(repeated.text(), /already recorded\. Nothing ran again/);
  assert.match(repeated.text(), /Approved, done/);
  assert.doesNotMatch(repeated.text(), /fail|Not recorded/i);
});

test("#939 card: what only the person can answer comes first, a score and a field name stay off it, and no verdict", () => {
  const draft_review = {
    standard: { name: "mission-standard", version: 3, source: "prompt_store" },
    needs_revision: [
      { aspect: "S1", name: "where the result lands", checked_by: "jev 0.17", span: "a durable location", why: "The worker chooses.", ask: "Which exact place?", fix: "Put it in the delivery field.", settled_by: "drafter" },
      { aspect: "S4", name: "a mechanism", checked_by: "jev 0.90", span: "Build a queue.", why: "It stops the worker.", ask: "Was this mechanism asked for?", settled_by: "drafter" },
      { aspect: "S2", name: "who may release", checked_by: "reviewer", why: "Nobody is named.", ask: "Who releases it?", settled_by: "person" },
    ],
    not_checked: [{ aspect: "S3", name: "running work", reason: "later" }, { aspect: "S4", name: "a mechanism", reason: "partly" }],
  };
  const c = mount({}, { draft_review, delivery: "a durable location", person_words: "keep it simple" });
  const t = c.text();
  assert.match(t, /3 open on the mission standard v3/);
  assert.equal((t.match(/a durable location/g) ?? []).length, 1, "the place is not repeated as its own quote");
  assert.match(t, /S1 below asks about this/);
  assert.match(t, /The mission says: Build a queue\./);
  assert.match(t, /keep it simple/);
  assert.ok(t.indexOf("Who releases it?") < t.indexOf("Which exact place?"), "the person's question comes first");
  assert.match(t, /Only you can answer this\. Write it under Instructions/);
  assert.match(t, /The drafting agent can answer this/);
  assert.match(t, /To put the drafting agent's questions to it, say what to revise under Instructions and send it back/);
  assert.match(t, /No check covers these, so read the mission for them:\s+S3\s+running work/);
  assert.doesNotMatch(t.slice(t.indexOf("No check covers")), /S4/, "an aspect already open is not also listed as not checked");
  assert.match(t, /Approving as it stands starts the session, and the worker reads these questions with the task/);
  assert.doesNotMatch(t, /verdict|0\.17|0\.90|delivery field/i);
  assert.equal(c.buttons().length, 2, "the person can still decide");
});

test("#939 card: another kind of request shows no block; a mission the report never saw says no check ran", () => {
  assert.doesNotMatch(mount({}).text(), /mission standard|No check ran/);
  assert.match(mount({}, { kind: "run_request" }).text(), /No check ran on this version of the mission/, "a mission with no report and no place still says so");
  assert.match(mount({}, { delivery: "./out.md" }).text(), /No check ran on this version of the mission/);
});

test("#939 card: nothing flagged is said as nothing flagged, with what went unchecked", () => {
  const c = mount({}, { draft_review: { standard: { version: 1 }, needs_revision: [], not_checked: [{ aspect: "S2", name: "who may release" }] } });
  assert.match(c.text(), /The mission standard v1/);
  assert.match(c.text(), /Nothing flagged on the aspects checked/);
  assert.match(c.text(), /No check covers these, so read the mission for them:\s+S2\s+who may release/);
});

test("#939 card: a mission's buttons carry no ring in any state, another request keeps its own, and a redraw keeps what they typed", async () => {
  const person = { standard: { version: 1 }, needs_revision: [{ aspect: "S2", name: "who may release", checked_by: "reviewer", why: "Nobody is named.", ask: "Who releases it?", settled_by: "person" }], not_checked: [] };
  const c = mount({}, { kind: "run_request", draft_review: person });
  const rings = (m) => m.root.find((n) => n.tag === "button" && /primary/.test(n.className)).length;
  assert.equal(rings(c), 0);
  assert.equal(c.root.find((n) => n.attrs["aria-label"] === "Go to Instructions").length, 1);

  const box = c.root.find((n) => n.tag === "textarea")[0];
  box.value = "Guillaume releases it";
  box.listeners.input[0]();
  c.redraw();
  assert.equal(c.root.find((n) => n.tag === "textarea")[0].value, "Guillaume releases it");

  const plain = mount({}, { kind: "run_request", draft_review: { standard: { version: 1 }, needs_revision: [{ aspect: "S1", name: "x", checked_by: "code", why: "w", ask: "a", settled_by: "drafter" }], not_checked: [] } });
  assert.equal(rings(plain), 0);
  assert.equal(plain.root.find((n) => n.attrs["aria-label"] === "Go to Instructions").length, 0);
  assert.equal(rings(mount({}, { kind: "run_request", draft_review: { standard: { version: 1 }, needs_revision: [], not_checked: [] } })), 0, "a clean report looks no different from an open one");
  assert.equal(rings(mount({}, { kind: "run_request", delivery: "./out.md" })), 0, "nor does a mission with no report");
  assert.equal(rings(mount({})), 1, "another kind of request keeps its ring");
});

test("#939 card: once decided the block leaves, and a reader who cannot decide is not told to answer", async () => {
  const person = { standard: { version: 1 }, needs_revision: [{ aspect: "S2", name: "who may release", checked_by: "reviewer", why: "Nobody is named.", ask: "Who releases it?", settled_by: "person" }], not_checked: [] };
  const done = mount({ decide_request: [{ projection: completed }] }, { draft_review: person, person_words: "keep it simple" });
  assert.match(done.text(), /The person's words, as the drafting agent quoted them/);
  await done.root.find((n) => n.tag === "button" && n.own === "Approve")[0].click();
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.doesNotMatch(done.text(), /open on the mission standard|Only you can answer/);

  const reader = mount({}, { draft_review: person }, { noToken: true });
  assert.match(reader.text(), /Only the person deciding can answer this/);
  assert.doesNotMatch(reader.text(), /Only you can answer|say what to revise/);
  assert.equal(reader.root.find((n) => n.attrs["aria-label"] === "Go to Instructions").length, 0);
  assert.equal(reader.root.find((n) => /yours/.test(n.className)).length, 0);
});

test("#939 card: an aspect checked in part says what is checked, and no sentence promises an Approve that is refused", () => {
  const c = mount({}, { kind: "run_request", draft_review: { standard: { version: 1 }, needs_revision: [], not_checked: [{ aspect: "S2", name: "who may release" }, { aspect: "S3", name: "running work", in_part: "only shared issues are compared" }] } });
  const t = c.text();
  assert.match(t, /Checked in part:\s+S3\s+running work \(only shared issues are compared\)/);
  assert.match(t, /No check covers these, so read the mission for them:\s+S2\s+who may release/);
  assert.doesNotMatch(t.slice(t.indexOf("No check covers")), /S3/);

  const open = { standard: { version: 1 }, needs_revision: [{ aspect: "S1", name: "x", checked_by: "code", why: "w", ask: "a", settled_by: "drafter" }], not_checked: [] };
  assert.match(mount({}, { kind: "run_request", draft_review: open }).text(), /Approving as it stands/);
  assert.doesNotMatch(mount({}, { kind: "run_request", draft_review: open, provider_authorization: { authorized: false } }).text(), /Approving as it stands/);
});

// jgwill/Miadi#1029: what the person sets on the card takes part in the model choice, and what they write does not.
const CHOICE = {
  permitted: ["opus", "sonnet", "haiku", "fable"],
  task_types: ["file_relevance", "architecture_refactor", "implementation", "review"],
  criticalities: ["normal", "security_critical"],
  labels: { task_type: { value: "implementation", set_by: "default" }, criticality: { value: "normal", set_by: "default" } },
};

test("#1029 card: a mission routed on Claude Code offers the model, task type and criticality, and sends what was set with its changes", async () => {
  const c = mount({ decide_request: [{ projection: completed }] }, { kind: "work_proposal", model_choice: CHOICE });
  assert.match(c.text(), /What you write goes to the agent and does not choose the model/);
  const selects = c.root.find((n) => n.tag === "select");
  assert.deepEqual(selects.map((s) => s.attrs.name), ["model", "task_type", "criticality"]);
  assert.match(selects[0].children[0].own, /Jev chooses/);
  const model = selects[0];
  model.value = "fable";
  model.listeners.change[0]();
  c.root.find((n) => n.tag === "button" && n.own === "Approve with my changes")[0].click();
  await new Promise((r) => setImmediate(r));
  const sent = c.calls.find((x) => x.name === "decide_request");
  assert.ok(sent, "a field is a change: it is sent with no instructions");
  assert.equal(sent.args.decision, "approve_with_changes");
  assert.equal(sent.args.model, "fable");
  assert.equal(sent.args.instructions, undefined);
  assert.equal(sent.args.task_type, undefined, "a field left as the request has it is not sent");
});

test("#1029 card: a field set with a plain Approve is refused on the card, and a request with no model choice shows none", async () => {
  const c = mount({}, { kind: "run_request", model_choice: CHOICE });
  const model = c.root.find((n) => n.tag === "select")[0];
  model.value = "opus";
  model.listeners.change[0]();
  await c.approve();
  assert.equal(c.calls.filter((x) => x.name === "decide_request").length, 0);
  assert.match(c.text(), /Approve with my changes/);
  assert.equal(mount({}, { kind: "run_request" }).root.find((n) => n.tag === "select").length, 0);
  assert.equal(mount({}).root.find((n) => n.tag === "select").length, 0);
});

const ACCOUNTS = { account: "jgi", label: "jgi (yours)", by: "requester_default", line: "As requested it opens in account jgi, where your missions open.", how: "To change the account, choose another here and press Approve with my changes.", choices: [{ account: "mia", label: "mia (Mia's, the factory's)", line: "With your changes it opens in account mia." }] };

test("#1301 card: the account is the first field, set to the person's own, and the one chosen is sent with the changes", async () => {
  const c = mount({ decide_request: [{ projection: completed }] }, { kind: "run_request", account_choice: ACCOUNTS, model_choice: CHOICE });
  const selects = c.root.find((n) => n.tag === "select");
  assert.deepEqual(selects.map((s) => s.attrs.name), ["account", "model", "task_type", "criticality"]);
  assert.equal(selects[0].children[0].own, "Keep: jgi (yours)");
  assert.match(c.text(), /As requested it opens in account jgi, where your missions open\. To change the account/);
  selects[0].value = "mia";
  selects[0].listeners.change[0]();
  assert.match(c.text(), /With your changes it opens in account mia\./);
  await c.approve();
  assert.equal(c.calls.filter((x) => x.name === "decide_request").length, 0, "a plain Approve does not drop the choice in silence");
  c.root.find((n) => n.tag === "button" && n.own === "Approve with my changes")[0].click();
  await new Promise((r) => setImmediate(r));
  const sent = c.calls.find((x) => x.name === "decide_request");
  assert.equal(sent.args.account, "mia");
  assert.equal(sent.args.model, undefined);
});

test("#1301 card: an account this person may not start in says so, and approving waits for another", async () => {
  const c = mount({}, { kind: "run_request", account_choice: { ...ACCOUNTS, account: "ava", label: "ava", refused: "You may not start a session in account ava.", refused_short: "Account ava is closed to you." } });
  assert.match(c.text(), /Account ava is closed to you\. Choose an account/);
  assert.match(c.text(), /To approve, choose an account below/);
  assert.equal(c.root.find((n) => n.tag === "select")[0].children[0].own, "Choose an account");
  c.root.find((n) => n.tag === "button" && n.own === "Approve with my changes")[0].click();
  await new Promise((r) => setImmediate(r));
  assert.equal(c.calls.filter((x) => x.name === "decide_request").length, 0);
});
