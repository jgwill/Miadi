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
function mount(answers) {
  const root = new El("main");
  const timers = [];
  const calls = [];
  const queues = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, [...v]]));
  const window = {
    openai: {
      toolOutput: {
        decisions: [{ id: REQ, kind: "review_operation_request", kind_label: "Review operation", title: "Create a review", by: "Guillaume", created_at: "2026-11-04T13:06:49Z", consequence: "Approving calls the review service once: create.", approval_url: APPROVAL_URL, projection: awaiting }],
        can_decide_here: true,
      },
      toolResponseMetadata: { "miadi/decisionTokens": { [REQ]: "1793000000.v1.mac" } },
      callTool(name, args) {
        calls.push({ name, args });
        const next = queues[name]?.shift();
        if (!next) return new Promise(() => {});
        return next.reject ? Promise.reject(new Error(next.reject)) : Promise.resolve({ structuredContent: next });
      },
    },
    addEventListener() {},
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
  return { buttons, text, links, approve, tick, calls, timers };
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
