/**
 * In-chat approval: a request is decided on a card rendered inside the client
 * (ChatGPT and other MCP Apps hosts), by the person's own click.
 *
 * Two locks keep the model that asked from approving:
 * - `decide_request` is declared for the card only (`_meta.ui.visibility: ["app"]`),
 *   so the host does not offer it to the model;
 * - it requires a decision token that travels only in the `_meta` of the
 *   `show_decisions` result, which hosts deliver to the card and keep from the
 *   model. The token is bound to one request, its version, one person and one
 *   OAuth client, and expires (7 days by default). A request decided once is no
 *   longer awaiting approval, so a token cannot decide twice.
 *
 * The token's lifetime is not what keeps a request safe: using it needs the same
 * person's bearer for the same client with `miadi:approve`, and that bearer can
 * already ask show_decisions for a fresh token. A short lifetime only made cards
 * left open for a few hours refuse their person (jgwill/Miadi#924).
 *
 * The sign-in must also carry `miadi:approve`, which a person grants by ticking
 * it, and Miadi must give them the write tier.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { newSecret } from "./store.js";
import { DEFAULT_DECISION_TOKEN_TTL } from "./config.js";

export const DECISIONS_CARD_URI = "ui://miadi/decisions-v2.html";
/**
 * Addresses the card had before. Every one stays readable, because a host keeps the tool metadata it read
 * until the connection is refreshed by hand, and it renders nothing for a template it cannot read: removing
 * v1 in 0.1.22 left ChatGPT drawing an empty card (jgwill/Miadi#939).
 */
export const DECISIONS_CARD_EARLIER_URIS = ["ui://miadi/decisions-v1.html"];
/** The default lifetime of a card's decision token, in seconds; MIADI_CONNECTOR_DECISION_TOKEN_TTL changes it. */
export const DECISION_TOKEN_TTL = DEFAULT_DECISION_TOKEN_TTL;
/** Where the tokens travel in a result's `_meta`, keyed by record id. */
export const DECISION_TOKENS_META = "miadi/decisionTokens";

export class DecisionTokens {
  private readonly secret: string;

  constructor(stateDir: string, readonly ttl: number = DECISION_TOKEN_TTL) {
    const file = join(stateDir, "decision-secret");
    if (!existsSync(file)) writeFileSync(file, newSecret(32), { mode: 0o600, flag: "wx" });
    this.secret = readFileSync(file, "utf8").trim();
  }

  private sign(recordId: string, personId: string, clientId: string, exp: number, version?: number): string {
    // A token is bound to the version the card showed (jgwill/Miadi#919); one minted before versions has none.
    const v = version === undefined ? "" : `\nv${version}`;
    return createHmac("sha256", this.secret).update(`${recordId}\n${personId}\n${clientId}\n${exp}${v}`).digest("base64url");
  }

  /** The key in a consent link: it opens one request, and only for the person that request names (jgwill/Miadi#925). */
  consentKey(recordId: string): string {
    return createHmac("sha256", this.secret).update(`consent\n${recordId}`).digest("base64url");
  }

  consentKeyOk(recordId: string, key: string): boolean {
    const expected = Buffer.from(this.consentKey(recordId));
    const given = Buffer.from(String(key ?? ""));
    return expected.length === given.length && timingSafeEqual(expected, given);
  }

  /** A token for one card: one request, at the version the card shows, for one person in one client. */
  issue(recordId: string, personId: string, clientId: string, now = Math.floor(Date.now() / 1000), version = 1): string {
    const exp = now + this.ttl;
    return `${exp}.v${version}.${this.sign(recordId, personId, clientId, exp, version)}`;
  }

  /** `stale`: the token is genuine but was minted for a version the request no longer holds. */
  verify(token: string, recordId: string, personId: string, clientId: string, now = Math.floor(Date.now() / 1000), currentVersion = 1): "ok" | "expired" | "invalid" | "stale" {
    const parts = String(token ?? "").split(".");
    const exp = Number(parts[0]);
    const versioned = parts.length === 3 && /^v\d+$/.test(parts[1]);
    const version = versioned ? Number(parts[1].slice(1)) : undefined;
    const mac = versioned ? parts[2] : parts.length === 2 ? parts[1] : "";
    if (!Number.isInteger(exp) || !mac) return "invalid";
    const expected = Buffer.from(this.sign(recordId, personId, clientId, exp, version));
    const given = Buffer.from(mac);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return "invalid";
    if (exp < now) return "expired";
    return (version ?? 1) === currentVersion ? "ok" : "stale";
  }
}

/**
 * The card. Self-contained: no network, no external script. It reads the
 * request list from the tool output and the tokens from the tool's metadata,
 * and calls `decide_request` through the host. In a host without that bridge it
 * shows each request's approval page instead.
 */
export const DECISIONS_CARD_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{color-scheme:light dark;--fg:#1d1b18;--muted:#5b5650;--line:#d9d4cc;--accent:#7a4a00;--ok:#1d6b3a;--err:#b00020;--chip:#f1ede6}
@media (prefers-color-scheme:dark){:root{--fg:#ece8e1;--muted:#b3ada4;--line:#3a3631;--accent:#ffd700;--ok:#7fd49b;--err:#ff8a80;--chip:#24211d}}
*{box-sizing:border-box}
body{margin:0;color:var(--fg);font:15px/1.45 system-ui,sans-serif;background:transparent}
main{padding:12px;display:grid;gap:12px}
.empty,.note{color:var(--muted)}
article{border:1px solid var(--line);border-radius:10px;padding:12px}
h2{font-size:15px;margin:0 0 4px}
.kind{display:inline-block;font-size:12px;padding:1px 8px;border-radius:999px;background:var(--chip);color:var(--muted);margin-bottom:6px}
.meta{font-size:13px;color:var(--muted);margin:0 0 6px}
.does{margin:6px 0;font-weight:600}
details{margin:6px 0}
summary{cursor:pointer;color:var(--muted);font-size:13px}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;margin:6px 0 0;max-height:240px;overflow:auto}
textarea{width:100%;min-height:64px;padding:8px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--fg);font:inherit;margin-top:8px}
.row{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
button{padding:8px 12px;border-radius:8px;border:1px solid var(--line);background:transparent;color:var(--fg);font:inherit;cursor:pointer;min-height:40px}
button.primary{border-color:var(--accent);outline:1px solid var(--accent)}
button:focus-visible,a:focus-visible,textarea:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
button[disabled]{opacity:.55;cursor:default}
a{color:inherit}
.done{color:var(--ok);font-weight:600}
.std{border-top:1px solid var(--line);margin:8px 0;padding-top:8px;display:grid;gap:8px}
h3{font-size:14px;margin:0;font-weight:600}
.aspects{list-style:none;margin:4px 0;padding:0;display:grid;gap:14px}
.asp{display:grid;grid-template-columns:16px 1fr;gap:6px;font-size:14px;overflow-wrap:anywhere}
.asp .gl{margin-top:3px;color:var(--muted);display:block}
.asp p{margin:1px 0}
.asp .nm{color:var(--muted)}
.asp .ask{font-weight:600}
.asp details{margin:0}
.asp details[open]{border-left:2px solid var(--accent);padding-left:8px;margin-top:2px}
.asp summary{padding:8px 0}
.who{display:flex;gap:8px;align-items:center}
.who .settler{flex:1}
.yours .settler{color:var(--fg);font-weight:600}
.yours .gl{color:var(--accent)}
.iconbtn{min-height:34px;width:34px;padding:0;display:inline-grid;place-items:center;flex:none;border-color:var(--accent);color:var(--accent)}
.openL{display:none}
details[open]>summary .openL{display:inline}
details[open]>summary .closedL{display:none}
.fact{margin:0;font-size:14px;overflow-wrap:anywhere}
.code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}
.small{font-size:13px;color:var(--muted);margin:0;overflow-wrap:anywhere}
blockquote{margin:4px 0 0;padding-left:8px;border-left:2px solid var(--line);font-size:14px;overflow-wrap:anywhere}
summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.mf{border-top:1px solid var(--line);margin:8px 0 0;padding-top:8px;display:grid;gap:6px}
.mf+.mf{margin-top:12px}
.mf .pair{display:grid;grid-template-columns:96px minmax(0,18rem);gap:8px;align-items:center;font-size:14px}
.asp.state.stopped .gl{color:var(--err)}
.asp.state.stopped p{color:var(--fg)}
.asp.state.set .gl{color:var(--fg)}
.asp.state.set p{color:var(--fg)}
.hint{margin:8px 0 0}
.does.asreq{font-weight:400;color:var(--muted)}
.mf select{width:100%;min-height:34px;padding:4px 8px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--fg);font:inherit}
.mf select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media (max-width:420px){.mf .pair{grid-template-columns:minmax(0,1fr);gap:2px}}
</style></head><body><main id="root" aria-live="polite"><p class="note">Loading requests…</p></main>
<script>
(function(){
  var root=document.getElementById("root");
  var decided={};
  // A redraw while a decision is being recorded must not offer the buttons again.
  var pending={};
  var errors={};
  // A decision still running is followed to its outcome (jgwill/Miadi#924): one read every POLL_MS, at most POLL_MAX.
  var POLL_MS=3000,POLL_MAX=100,polls={};
  // An error that leaves the request open offers its approval page under it.
  var relink={};
  function el(tag,attrs,text){var e=document.createElement(tag);if(attrs)for(var k in attrs){if(k==="class")e.className=attrs[k];else e.setAttribute(k,attrs[k]);}if(text!=null)e.textContent=text;return e;}
  function host(){return window.openai||null;}
  function data(){var h=host();return h&&h.toolOutput?h.toolOutput:null;}
  function tokens(){var h=host();var m=h&&h.toolResponseMetadata;return (m&&m["${DECISION_TOKENS_META}"])||{};}
  function render(){
    var d=data();root.textContent="";
    if(!d){root.appendChild(el("p",{class:"note"},"Waiting for the request list."));return;}
    var list=d.decisions||[];
    if(!list.length){root.appendChild(el("p",{class:"empty"},d.message||"No request is waiting for a decision."));return;}
    if(!d.can_decide_here&&d.reason){root.appendChild(el("p",{class:"note"},d.reason));}
    var t=tokens();
    list.forEach(function(r){root.appendChild(card(r,t[r.id]));});
  }
  // Where a request stands, as the connector projected it: the label, its lines, and the review it produced.
  function decidedBlock(d){
    var box=el("div",{role:"status",class:d.cls});
    if(d.note)box.appendChild(el("p",{class:"line"},d.note));
    box.appendChild(el("p",{class:"label"},d.label));
    (d.lines||[]).forEach(function(l){box.appendChild(el("p",{class:"line"},l));});
    if(d.url){var p=el("p",{class:"line"});p.appendChild(el("a",{href:d.url,target:"_blank",rel:"noopener"},d.url));box.appendChild(p);}
    return box;
  }
  function toolResult(res){
    var out=(res&&(res.structuredContent||res.structured_content))||null;
    if(!out&&res&&res.content&&res.content[0]&&res.content[0].text){try{out=JSON.parse(res.content[0].text);}catch(e){out={message:res.content[0].text};}}
    return out;
  }
  function projectionView(p,note){return {cls:p.stage==="failed"?"fail":["recording","dispatching"].indexOf(p.stage)!==-1?"note":"done",stage:p.stage,label:p.label,lines:p.lines||[],url:p.receipt_url||null,note:note||null};}
  // Read where a request stands. Still running: read again later. Never decided (the call was lost on the way): offer the decision again.
  function follow(r,lost){
    if(!host()||!host().callTool)return;
    polls[r.id]=(polls[r.id]||0)+1;
    host().callTool("get_run_result",{record_id:r.id}).then(function(res){
      var out=toolResult(res);var p=out&&(out.projection||(out.data&&out.data.projection));
      if(!p){if(lost){delete decided[r.id];errors[r.id]=lost;}render();return;}
      if(p.stage==="awaiting_decision"){delete decided[r.id];if(lost)errors[r.id]=lost+" Nothing was decided; decide again.";render();return;}
      var note=decided[r.id]&&decided[r.id].note;
      decided[r.id]=projectionView(p,note);delete errors[r.id];render();
      if(p.stage==="recording"&&polls[r.id]<POLL_MAX)setTimeout(function(){follow(r);},POLL_MS);
    },function(err){
      if(lost){decided[r.id]={cls:"note",stage:"recording",label:"Your decision may be recorded. Checking again…",lines:[],url:null,note:null};render();}
      if(polls[r.id]<POLL_MAX)setTimeout(function(){follow(r,lost);},POLL_MS);
    });
  }
  var SETTLED={drafter:"The drafting agent can answer this.",person:"Only you can answer this. Write it under Instructions.",bystander:"Only the person deciding can answer this, in their instructions.",local_agent:"A local agent can settle this from the running system."};
  var ARROW='<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17V3"/><path d="m6 11 6 6 6-6"/><path d="M19 21H5"/></svg>';
  var DASHED='<path d="M10.1 2.182a10 10 0 0 1 3.8 0"/><path d="M13.9 21.818a10 10 0 0 1-3.8 0"/><path d="M17.609 3.721a10 10 0 0 1 2.69 2.7"/><path d="M2.182 13.9a10 10 0 0 1 0-3.8"/><path d="M20.279 17.609a10 10 0 0 1-2.7 2.69"/><path d="M21.818 10.1a10 10 0 0 1 0 3.8"/><path d="M3.721 6.391a10 10 0 0 1 2.7-2.69"/><path d="M6.391 20.279a10 10 0 0 1-2.69-2.7"/>';var TRI='<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>';var USERCHECK='<path d="m16 11 2 2 4-4"/><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>';var USER='<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>';var CPU='<path d="M12 20v2"/><path d="M12 2v2"/><path d="M17 20v2"/><path d="M17 2v2"/><path d="M2 12h2"/><path d="M2 17h2"/><path d="M2 7h2"/><path d="M20 12h2"/><path d="M20 17h2"/><path d="M20 7h2"/><path d="M7 20v2"/><path d="M7 2v2"/><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="8" y="8" width="8" height="8" rx="1"/>';var EYE='<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>';
  function glyph(label,paths){return '<svg role="img" aria-label="'+label+'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>';}
  // A redraw rebuilds the card: what the person typed and which reasons they opened stay.
  var typed={};var whyOpen={};var boxes={};
  // The fields a person set on a card, by request: the account (jgwill/Miadi#1301) and the model fields; the instructions set neither (jgwill/Miadi#1029).
  var chosen={};
  function fieldsOf(id){var c=chosen[id]||{};var out={};["account","model","task_type","criticality"].forEach(function(k){if(c[k])out[k]=c[k];});return out;}
  // A floor no permitted model meets, and no model named: approving as requested is refused (jgwill/Miadi#1028).
  function floorUnmet(r){var m=r.model_choice;return Boolean(m&&m.floor&&!m.requested_model&&!(m.met_by&&m.met_by.length));}
  // The account the request opens in is not open to this person, and they chose no other (jgwill/Miadi#1301).
  function accountRefused(r){var a=r.account_choice;return Boolean(a&&a.refused&&!fieldsOf(r.id).account);}
  // One labelled select; the card is drawn again on a change so its lines and buttons say what is true now, and focus returns to it (critic U16).
  function picker(r,box,name,label,keep,options){
    var c=chosen[r.id]||(chosen[r.id]={});
    var row=el("div",{class:"pair"});var id="mf-"+name+"-"+String(r.id).replace(/[^A-Za-z0-9-]/g,"");
    row.appendChild(el("label",{for:id},label));
    var sel=el("select",{id:id,name:name});sel.appendChild(el("option",{value:""},keep));
    options.forEach(function(o){sel.appendChild(el("option",{value:o[0]},o[1]));});
    sel.value=c[name]||"";
    sel.addEventListener("change",function(){c[name]=sel.value;render();var again=document.getElementById(id);if(again&&again!==root&&again.focus)again.focus();});
    row.appendChild(sel);box.appendChild(row);
  }
  // Whose account the session opens in, and the choice of another, before the click (jgwill/Miadi#1301).
  function accountBlock(r){
    var a=r.account_choice;var box=el("div",{class:"mf",role:"group","aria-label":"The account this mission opens in"});
    var set=fieldsOf(r.id).account;var picked=(a.choices||[]).filter(function(c){return c.account===set;})[0];
    if(picked)box.appendChild(stateLine("Set by you",USERCHECK,function(t){t.textContent=picked.line;},"set"));
    else if(a.refused)box.appendChild(stateLine("Refused",TRI,function(t){t.textContent=a.refused_short+(a.choices.length?" Choose an account and press Approve with my changes.":"");},"stopped"));
    else box.appendChild(stateLine("Account",USER,function(t){t.textContent=a.line+(a.how?" "+a.how:"");}));
    if(a.choices&&a.choices.length)picker(r,box,"account","Account",a.refused?"Choose an account":"Keep: "+a.label,a.choices.map(function(c){return [c.account,c.label];}));
    return box;
  }
  function modelBlock(r){
    var m=r.model_choice;var box=el("div",{class:"mf",role:"group","aria-label":"The model for this mission"});
    var c=chosen[r.id]||(chosen[r.id]={});
    // What approving with these changes does, said before the click (critic U1).
    var set=fieldsOf(r.id);
    // A model named here settles the floor's refusal: the line then says what runs, once (critic U18).
    if(floorUnmet(r)&&!set.model)box.appendChild(stateLine("Refused",TRI,function(t){t.textContent="No permitted model meets the floor ("+m.floor+"). Approving as requested is refused; name a model here and press Approve with my changes.";},"stopped"));
    else if(m.floor&&!floorUnmet(r))box.appendChild(el("p",{class:"small"},"Floor set by the requester: "+m.floor+"; met by "+m.met_by.join(", ")+"."));
    if(set.model)box.appendChild(stateLine("Set by you",USERCHECK,function(t){t.textContent="With your changes it runs on "+set.model+", set by you; Jev is not asked."+(m.floor&&(m.met_by||[]).indexOf(set.model)===-1?" That is below the requester's floor ("+m.floor+").":"");},"set"));
    else if(set.task_type||set.criticality)box.appendChild(stateLine("Set by you",USERCHECK,function(t){t.textContent="With your changes Jev chooses from task type "+(set.task_type||m.labels.task_type.value)+" and criticality "+(set.criticality||m.labels.criticality.value)+".";},"set"));
    box.appendChild(stateLine("Instructions do not choose the model",CPU,function(t){t.textContent="What you write goes to the agent and does not choose the model. To change the model, set it here and press Approve with my changes.";}));
    function pick(name,label,keep,values,noteOf){picker(r,box,name,label,keep,values.map(function(v){return [v,v+(noteOf?noteOf(v):"")];}));}
    var lab=function(l){return l.value+(l.set_by==="default"?" (default)":"");};
    var below=function(v){return m.floor&&(m.met_by||[]).indexOf(v)===-1?" (below the floor)":"";};
    pick("model","Model",m.requested_model?"Keep: "+m.requested_model:floorUnmet(r)?"Choose a model":"Keep: Jev chooses",m.permitted||[],below);
    // With a model set, Jev is not asked, so the labels it reads would change nothing (critic U17).
    if(set.model){delete c.task_type;delete c.criticality;}
    if(!m.requested_model&&m.labels&&!set.model){
      pick("task_type","Task type","Keep: "+lab(m.labels.task_type),m.task_types||[]);
      pick("criticality","Criticality","Keep: "+lab(m.labels.criticality),m.criticalities||[]);
    }
    return box;
  }
  function stateLine(label,paths,build,cls){var row=el("div",{class:"asp state"+(cls?" "+cls:"")});var g=el("span",{class:"gl"});g.innerHTML=glyph(label,paths);row.appendChild(g);var t=el("p",{class:"small"});build(t);row.appendChild(t);return row;}
  // The mission standard's open aspects, for the person deciding: what only they can answer first, and no verdict (jgwill/Miadi#939).
  function standardBlock(r,token){
    var rv=r.draft_review;
    var canAnswer=Boolean(token&&host()&&host().callTool);
    var s=el("section",{class:"std","aria-label":"The mission standard"});
    var list=rv?(rv.needs_revision||[]).slice().sort(function(a,b){var p=(b.settled_by==="person"?1:0)-(a.settled_by==="person"?1:0);return p||String(a.aspect).localeCompare(String(b.aspect));}):[];
    var version=rv&&rv.standard?" v"+rv.standard.version:"";
    s.appendChild(el("h3",null,list.length?list.length+" open on the mission standard"+version:"The mission standard"+version));
    if(r.delivery){
      var place=el("p",{class:"fact"});place.appendChild(el("span",{class:"small"},"The result lands at: "));var disputed=list.some(function(f){return f.aspect==="S1";});
      place.appendChild(el("span",disputed?{class:"small"}:null,r.delivery));
      if(disputed)place.appendChild(el("span",{class:"small"}," (S1 below asks about this)"));
      s.appendChild(place);
    }
    if(r.person_words){var w=el("div");w.appendChild(el("p",{class:"small"},"The person's words, as the drafting agent quoted them:"));w.appendChild(el("blockquote",null,r.person_words));s.appendChild(w);}
    if(!rv){s.appendChild(stateLine("Read it yourself",EYE,function(t){t.textContent="No check ran on this version of the mission. Read it yourself.";}));return s;}
    if(!list.length)s.appendChild(stateLine("Nothing flagged",DASHED,function(t){t.textContent="Nothing flagged on the aspects checked.";}));
    else{
      var ul=el("ul",{class:"aspects"});
      list.forEach(function(f){
        var mine=f.settled_by==="person"&&canAnswer;
        var row=el("li",{class:"asp"+(mine?" yours":"")});
        var g=el("span",{class:"gl"});g.innerHTML=glyph("Open aspect",DASHED);row.appendChild(g);
        var t=el("div");
        var name=el("p",{class:"nm"});name.appendChild(el("span",{class:"code"},f.aspect));name.appendChild(el("span",null," "+f.name));t.appendChild(name);
        t.appendChild(el("p",{class:"ask"},f.ask));
        if(f.span&&f.span!==r.delivery)t.appendChild(el("p",{class:"small"},"The mission says: "+f.span));
        if(f.note)t.appendChild(el("p",{class:"small"},f.note));
        var who=el("div",{class:"who"});
        who.appendChild(el("p",{class:"small settler"},(f.settled_by==="person"&&!canAnswer?SETTLED.bystander:SETTLED[f.settled_by])||f.settled_by));
        if(mine){
          var go=el("button",{type:"button",class:"iconbtn","aria-label":"Go to Instructions",title:"Go to Instructions"});go.innerHTML=ARROW;
          go.addEventListener("click",function(){var box=boxes[r.id];if(box){if(box.scrollIntoView)box.scrollIntoView({block:"center"});box.focus();}});
          who.appendChild(go);
        }
        t.appendChild(who);
        var key=r.id+"/"+f.aspect;
        var why=el("details");if(whyOpen[key])why.setAttribute("open","");
        why.addEventListener("toggle",function(){whyOpen[key]=why.open;});
        var sum=el("summary");sum.appendChild(el("span",{class:"closedL"},"Why"));sum.appendChild(el("span",{class:"openL"},"Hide why"));why.appendChild(sum);
        why.appendChild(el("p",{class:"small"},f.why));
        var by=String(f.checked_by||"").split(" ")[0]==="jev"?"Jev":f.checked_by==="code"?"a check in code":"the "+f.checked_by;
        why.appendChild(el("p",{class:"small"},"Flagged by "+by+"."));
        t.appendChild(why);
        row.appendChild(t);ul.appendChild(row);
      });
      s.appendChild(ul);
    }
    var open={};list.forEach(function(f){open[f.aspect]=true;});
    var unseen=(rv.not_checked||[]).filter(function(n){return !open[n.aspect];});
    var rest=unseen.filter(function(n){return !n.in_part;});
    unseen.filter(function(n){return n.in_part;}).forEach(function(n){
      s.appendChild(stateLine("Checked in part",EYE,function(t){t.appendChild(el("span",null,"Checked in part: "));t.appendChild(el("span",{class:"code"},n.aspect));t.appendChild(el("span",null," "+n.name+" ("+n.in_part+")"));}));
    });
    if(rest.length)s.appendChild(stateLine("Read it yourself",EYE,function(t){
      t.appendChild(el("span",null,"No check covers these, so read the mission for them: "));
      rest.forEach(function(n,i){if(i)t.appendChild(el("span",null," · "));t.appendChild(el("span",{class:"code"},n.aspect));t.appendChild(el("span",null," "+n.name));});
    }));
    if(canAnswer&&list.some(function(f){return f.settled_by==="drafter";}))s.appendChild(el("p",{class:"small"},"To put the drafting agent's questions to it, say what to revise under Instructions and send it back."));
    var refused=(r.provider_authorization&&r.provider_authorization.authorized===false)||floorUnmet(r)||(r.account_choice&&r.account_choice.refused);
    if(canAnswer&&list.length&&!refused)s.appendChild(el("p",{class:"small"},"Approving as it stands starts the session, and the worker reads these questions with the task."));
    return s;
  }
  function card(r,token){
    var a=el("article",{"aria-label":r.title});
    a.appendChild(el("span",{class:"kind"},r.kind_label||r.kind));
    a.appendChild(el("h2",null,r.title));
    a.appendChild(el("p",{class:"meta"},"Asked by "+r.by+(r.via?" through "+r.via:"")+" · "+new Date(r.created_at).toLocaleString()+(r.circle?" · "+r.circle+" circle":"")));
    // With a field set, this sentence is what approving as requested does; the blocks below say what the changes do (critic U1).
    var changed=Boolean(Object.keys(fieldsOf(r.id)).length&&!floorUnmet(r)&&!accountRefused(r));
    var closed=Boolean(r.account_choice&&r.account_choice.refused);
    // A refusal is a state, so it carries its glyph, until the person chose an account that answers it.
    if(!decided[r.id]&&(floorUnmet(r)||accountRefused(r)))a.appendChild(stateLine("Refused",TRI,function(t){t.className="does";t.textContent=r.consequence;},"stopped"));
    else a.appendChild(el("p",{class:changed?"does asreq":"does"},changed?(closed?"As requested it is refused. "+r.account_choice.refused_short:"As requested, "+r.consequence.charAt(0).toLowerCase()+r.consequence.slice(1)):r.consequence));
    if(r.intention)a.appendChild(el("p",null,r.intention));
    if(!decided[r.id]&&!pending[r.id]&&r.projection&&r.projection.stage==="awaiting_decision"&&(r.kind==="run_request"||r.kind==="work_proposal"||r.draft_review||r.delivery||r.person_words))a.appendChild(standardBlock(r,token));
    var det=el("details");det.appendChild(el("summary",null,"What exactly is asked"));det.appendChild(el("pre",null,r.detail||""));a.appendChild(det);
    var status=el("p",{role:"status"});
    if(r.projection&&r.projection.stage!=="awaiting_decision"&&(!decided[r.id]||["recording","dispatching"].indexOf(r.projection.stage)===-1)){decided[r.id]=projectionView(r.projection);}
    if(decided[r.id]){
      var shown=decided[r.id];a.appendChild(decidedBlock(shown));
      if(shown.stage==="recording"&&polls[r.id]===undefined&&host()&&host().callTool){polls[r.id]=0;setTimeout(function(){follow(r);},POLL_MS);}
      if(["recording","dispatching"].indexOf(shown.stage)!==-1&&host()&&host().callTool){
        var refresh=el("button",{type:"button"},"Refresh status");
        refresh.addEventListener("click",function(){
          refresh.disabled=true;
          host().callTool("get_run_result",{record_id:r.id}).then(function(res){
            var out=toolResult(res);var p=out&&(out.projection||(out.data&&out.data.projection));
            if(p){decided[r.id]=projectionView(p);delete errors[r.id];}
            else{errors[r.id]=(out&&out.message)||"Status could not be refreshed.";}
            render();
          },function(err){errors[r.id]="Status could not be refreshed: "+String(err&&err.message||err);render();});
        });
        a.appendChild(refresh);
      }
      if(errors[r.id])a.appendChild(el("p",{class:"fail",role:"status"},errors[r.id]));
      return a;
    }
    function approvalLink(){var p=el("p",{class:"note"});p.appendChild(document.createTextNode(r.kind==="participant_consent_request"?"Only the person it asks decides this. Its page: ":"Decide on its approval page: "));p.appendChild(el("a",{href:r.approval_url,target:"_blank",rel:"noopener"},"open the approval page"));return p;}
    if(pending[r.id]){status.className="note";status.textContent="Recording your decision…";a.appendChild(status);return a;}
    if(!token||!host()||!host().callTool){a.appendChild(approvalLink());return a;}
    // With model fields, the rule for instructions is a line of its own: a placeholder is clipped and leaves once typing starts (critic U8).
    var hintId="ih-"+String(r.id).replace(/[^A-Za-z0-9-]/g,"");
    var choosable=[];if(r.account_choice&&r.account_choice.choices.length)choosable.push("account");if(r.model_choice)choosable.push("model");
    if(choosable.length)a.appendChild(el("p",{class:"small hint",id:hintId},"Instructions are needed to send back. "+(r.account_choice&&r.account_choice.refused&&r.account_choice.choices.length?"To approve, choose an account below; what you write here goes with it.":"To approve with changes, write them or set the "+choosable.join(" or the ")+" below.")));
    var hint=choosable.length?"Instructions or changes":"Instructions or changes (needed to approve with changes or send back)";
    var ta=el("textarea",choosable.length?{"aria-label":hint,placeholder:hint,"aria-describedby":hintId}:{"aria-label":hint,placeholder:hint});
    ta.value=typed[r.id]||"";boxes[r.id]=ta;
    ta.addEventListener("input",function(){typed[r.id]=ta.value;});
    a.appendChild(ta);
    if(r.account_choice)a.appendChild(accountBlock(r));
    if(r.model_choice)a.appendChild(modelBlock(r));
    var row=el("div",{class:"row"});
    // The ring on a mission would move with its report and read as a verdict, so a mission's buttons carry none (jgwill/Miadi#939).
    var mission=r.kind==="run_request"||r.kind==="work_proposal";
    var buttons=[["approve","Approve",mission?"":"primary"],["approve_with_changes","Approve with my changes",""],["request_revision","Send back for revision",""],["decline","Decline",""]];
    // A Mission whose work was done elsewhere is decided as such, with where in the instructions; nothing runs (jgwill/Miadi#1344).
    if(mission)buttons.push(["done_elsewhere","Done outside this request",""]);
    var btns=[];
    // A field set, or a floor no model meets, leaves only Approve with my changes: the plain Approve would be refused (critic U1, U5).
    var asRequestedOff=Boolean(floorUnmet(r)||accountRefused(r)||Object.keys(fieldsOf(r.id)).length);
    buttons.forEach(function(b){var x=el("button",{type:"button",class:b[2]},b[1]);x.addEventListener("click",function(){go(b[0]);});if(b[0]==="approve"&&asRequestedOff){x.disabled=true;x.setAttribute("title",floorUnmet(r)?"No permitted model meets the floor: name one and use Approve with my changes":accountRefused(r)?"You may not start a session in that account: choose one and use Approve with my changes":"A field is set: use Approve with my changes, or set it back to Keep");}btns.push(x);row.appendChild(x);});
    a.appendChild(row);a.appendChild(status);
    if(errors[r.id]){status.className="fail";status.textContent=errors[r.id];if(relink[r.id])a.appendChild(approvalLink());}
    function go(choice){
      var text=ta.value.trim();
      var set=fieldsOf(r.id);var any=Object.keys(set).length>0;
      if(any&&choice==="approve"){status.className="fail";status.textContent="A field you set changes the request: press Approve with my changes, or set it back to Keep.";return;}
      if(choice==="approve_with_changes"&&accountRefused(r)){status.className="fail";status.textContent="Choose an account you may start a session in.";return;}
      if((choice==="approve_with_changes"&&!text&&!any)||(choice==="request_revision"&&!text)||(choice==="done_elsewhere"&&!text)){status.className="fail";status.textContent=choice==="request_revision"?"Say what to revise.":choice==="done_elsewhere"?"Say where the work was done.":"Write the changes to apply, or set one of the fields.";ta.focus();return;}
      btns.forEach(function(x){x.disabled=true;});status.className="note";status.textContent="Recording your decision…";pending[r.id]=true;delete errors[r.id];
      var args={record_id:r.id,decision:choice,instructions:text||undefined,decision_token:token};
      if(choice==="approve_with_changes")for(var k in set)args[k]=set[k];
      host().callTool("decide_request",args).then(function(res){
        var out=toolResult(res);
        // The connector answers with the request's projection, also when a click finds it decided already.
        var proj=out&&(out.projection||(out.detail&&out.detail.projection));
        var code=out&&out.error;
        delete pending[r.id];
        // The token expired or the request was revised, and it still awaits a decision: say so and keep it open.
        if(code&&(!proj||proj.stage==="awaiting_decision")){errors[r.id]=(out&&out.message)||"Not recorded.";relink[r.id]=true;render();return;}
        var note=out&&out.replayed?"This decision was already recorded. Nothing ran again.":code==="decision_conflict"?"A different decision was recorded first. Here is where it stands.":code==="already_decided"?"This request was already decided. Here is where it stands.":null;
        if(proj){decided[r.id]=projectionView(proj,note);}
        else{decided[r.id]={cls:code?"fail":"done",label:code?((out&&out.message)||"Not recorded."):((out&&out.summary)||"Recorded."),lines:[],url:null,note:null};}
        render();
      },function(err){
        // The host gave up waiting; the connector may still have recorded it. Read before offering the buttons again (#924).
        delete pending[r.id];
        decided[r.id]={cls:"note",stage:"recording",label:"Checking whether your decision was recorded…",lines:[],url:null,note:null};
        polls[r.id]=0;render();
        follow(r,"Not recorded: "+(err&&err.message?err.message:String(err))+".");
      });
    }
    return a;
  }
  window.addEventListener("openai:set_globals",render);
  render();
})();
</script></body></html>`;
