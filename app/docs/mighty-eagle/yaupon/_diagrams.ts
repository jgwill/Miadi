/** D10 — the tested Termux install path, with its three workaround branches. */
export const DIAGRAM_YAUPON_INSTALL = `
flowchart TD
  Lock["termux-wake-lock<br/>hold breath during install"]
  Clone["git clone NousResearch/hermes-agent<br/>→ ~/src/hermes-agent"]
  Pin["git checkout &lt;herd-pin&gt;<br/>06c72970"]
  Venv["python -m venv venv<br/>source venv/bin/activate"]
  API["export ANDROID_API_LEVEL=$(getprop ro.build.version.sdk)<br/>critical for rust-built wheels"]
  Pip["pip install -e '.[termux]'<br/>-c constraints-termux.txt"]
  PS["psutil<br/>patch _common.py: treat android as LINUX<br/>install from patched local source"]
  PL["Pillow<br/>pkg install python-pillow<br/>symlink system package into venv"]
  UV["uvloop<br/>skip entirely — uvicorn falls back<br/>to asyncio; fine for oneshot"]
  Link["ln -sf venv/bin/hermes $PREFIX/bin/hermes"]
  Doc["hermes version &amp;&amp; hermes doctor"]
  Unlock["termux-wake-unlock"]
  Lock --> Clone --> Pin --> Venv --> API --> Pip
  Pip -.-> PS
  Pip -.-> PL
  Pip -.-> UV
  PS -.-> Link
  PL -.-> Link
  UV -.-> Link
  Pip --> Link --> Doc --> Unlock
  classDef critical fill:#2a2a2a,stroke:#DC143C,color:#f9f9f9
  classDef work fill:#2a2a2a,stroke:#d4a843,color:#f9f9f9
  classDef leaf fill:#2a2a2a,stroke:#34d399,color:#f9f9f9
  classDef plain fill:#eef4fa,stroke:#5a9ec6,color:#1c1c1c
  class API critical
  class PS,PL,UV work
  class Doc,Unlock leaf
  class Lock,Clone,Pin,Venv,Pip,Link plain
`
