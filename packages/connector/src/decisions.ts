/**
 * In-chat approval: a request is decided on a card rendered inside the client
 * (ChatGPT and other MCP Apps hosts), by the person's own click.
 *
 * Two locks keep the model that asked from approving:
 * - `decide_request` is declared for the card only (`_meta.ui.visibility: ["app"]`),
 *   so the host does not offer it to the model;
 * - it requires a decision token that travels only in the `_meta` of the
 *   `show_decisions` result, which hosts deliver to the card and keep from the
 *   model. The token is bound to one request, one person and one OAuth client,
 *   and expires. A request decided once is no longer awaiting approval, so a
 *   token cannot be used twice.
 *
 * The sign-in must also carry `miadi:approve`, which a person grants by ticking
 * it, and Miadi must give them the write tier.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { newSecret } from "./store.js";

export const DECISIONS_CARD_URI = "ui://miadi/decisions-v1.html";
export const DECISION_TOKEN_TTL = 30 * 60;
/** Where the tokens travel in a result's `_meta`, keyed by record id. */
export const DECISION_TOKENS_META = "miadi/decisionTokens";

export class DecisionTokens {
  private readonly secret: string;

  constructor(stateDir: string) {
    const file = join(stateDir, "decision-secret");
    if (!existsSync(file)) writeFileSync(file, newSecret(32), { mode: 0o600, flag: "wx" });
    this.secret = readFileSync(file, "utf8").trim();
  }

  private sign(recordId: string, personId: string, clientId: string, exp: number, version?: number): string {
    // A token is bound to the version the card showed (jgwill/Miadi#919); one minted before versions has none.
    const v = version === undefined ? "" : `\nv${version}`;
    return createHmac("sha256", this.secret).update(`${recordId}\n${personId}\n${clientId}\n${exp}${v}`).digest("base64url");
  }

  /** A token for one card: one request, at the version the card shows, for one person in one client. */
  issue(recordId: string, personId: string, clientId: string, now = Math.floor(Date.now() / 1000), version = 1): string {
    const exp = now + DECISION_TOKEN_TTL;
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
.fail{color:var(--err);font-weight:600}
</style></head><body><main id="root" aria-live="polite"><p class="note">Loading requests…</p></main>
<script>
(function(){
  var root=document.getElementById("root");
  var decided={};
  // A redraw while a decision is being recorded must not offer the buttons again.
  var pending={};
  var errors={};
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
  function projectionView(p,note){return {cls:p.stage==="failed"?"fail":"done",stage:p.stage,label:p.label,lines:p.lines||[],url:p.receipt_url||null,note:note||null};}
  function card(r,token){
    var a=el("article",{"aria-label":r.title});
    a.appendChild(el("span",{class:"kind"},r.kind_label||r.kind));
    a.appendChild(el("h2",null,r.title));
    a.appendChild(el("p",{class:"meta"},"Asked by "+r.by+(r.via?" through "+r.via:"")+" · "+new Date(r.created_at).toLocaleString()+(r.circle?" · "+r.circle+" circle":"")));
    a.appendChild(el("p",{class:"does"},r.consequence));
    if(r.intention)a.appendChild(el("p",null,r.intention));
    var det=el("details");det.appendChild(el("summary",null,"What exactly is asked"));det.appendChild(el("pre",null,r.detail||""));a.appendChild(det);
    var status=el("p",{role:"status"});
    if(r.projection&&r.projection.stage!=="awaiting_decision"&&(!decided[r.id]||["recording","dispatching"].indexOf(r.projection.stage)===-1)){decided[r.id]=projectionView(r.projection);}
    if(decided[r.id]){
      var shown=decided[r.id];a.appendChild(decidedBlock(shown));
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
    if(pending[r.id]){status.className="note";status.textContent="Recording your decision…";a.appendChild(status);return a;}
    if(!token||!host()||!host().callTool){
      var p=el("p",{class:"note"});p.appendChild(document.createTextNode("Decide on its approval page: "));
      var link=el("a",{href:r.approval_url,target:"_blank",rel:"noopener"},"open the approval page");p.appendChild(link);a.appendChild(p);return a;
    }
    var ta=el("textarea",{"aria-label":"Instructions or changes (needed to approve with changes or send back)",placeholder:"Instructions or changes (needed to approve with changes or send back)"});
    a.appendChild(ta);
    var row=el("div",{class:"row"});
    var buttons=[["approve","Approve","primary"],["approve_with_changes","Approve with my changes",""],["request_revision","Send back for revision",""],["decline","Decline",""]];
    var btns=[];
    buttons.forEach(function(b){var x=el("button",{type:"button",class:b[2]},b[1]);x.addEventListener("click",function(){go(b[0]);});btns.push(x);row.appendChild(x);});
    a.appendChild(row);a.appendChild(status);
    if(errors[r.id]){status.className="fail";status.textContent=errors[r.id];}
    function go(choice){
      var text=ta.value.trim();
      if((choice==="approve_with_changes"||choice==="request_revision")&&!text){status.className="fail";status.textContent=choice==="request_revision"?"Say what to revise.":"Write the changes to apply.";ta.focus();return;}
      btns.forEach(function(x){x.disabled=true;});status.className="note";status.textContent="Recording your decision…";pending[r.id]=true;delete errors[r.id];
      host().callTool("decide_request",{record_id:r.id,decision:choice,instructions:text||undefined,decision_token:token}).then(function(res){
        var out=toolResult(res);
        // The connector answers with the request's projection, also when a click finds it decided already.
        var proj=out&&out.projection;
        var already=!!(out&&out.error==="already_decided");
        var ok=out&&!out.error;
        delete pending[r.id];
        if(proj){decided[r.id]=projectionView(proj,already?"This request was already decided. Here is where it stands.":null);}
        else{decided[r.id]={cls:ok?"done":"fail",label:ok?(out.summary||"Recorded."):((out&&out.message)||"Not recorded."),lines:[],url:null,note:null};}
        render();
      },function(err){delete pending[r.id];errors[r.id]="Not recorded: "+(err&&err.message?err.message:String(err));render();});
    }
    return a;
  }
  window.addEventListener("openai:set_globals",render);
  render();
})();
</script></body></html>`;
