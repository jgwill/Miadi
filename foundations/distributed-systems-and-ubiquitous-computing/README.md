# Distributed Systems and Ubiquitous Computing

**Address** `miadi-foundation:distributed-systems-and-ubiquitous-computing` · **Date** 2026-12-18 · **Tracking** jgwill/Miadi#1313

## Distributed systems architecture

Autonomous machines cooperate through network interfaces while retaining their own processes and state. Gaia resolves references and presents the cockpit, HU runs its own Tide and tmux, and ilex hosts the wheel. Explicit resource identity and failure reporting preserve the meaning of sessions across independently available nodes. [Van Steen and Tanenbaum, 2016](https://doi.org/10.1007/s00607-016-0508-7).

## Access control and secure communication

Protection associates operations on resources with authorized subjects. The wheel associates a host-qualified account with a person and their session relations. Gaia checks that relation for each read or act, and authenticated SSH transports bounded operations to the account. [Lampson, 1971](https://bwlampson.site/08-Protection/WebPage.html), [RFC 4251](https://www.rfc-editor.org/info/rfc4251/).

## Ubiquitous computing

Weiser describes computing woven into everyday environments through interconnected devices. A phone and a workstation may hold complementary parts of one creative practice. Device identity, intermittent connectivity and different account models matter when a Termux session joins the cockpit. [Weiser, 1991](https://courses.media.mit.edu/2014fall/mas834/wp-content/uploads/sites/6/2014/09/weiser-sciam91-ubicomp.pdf).
