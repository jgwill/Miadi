---
title: "Ceremonies and Circles Get an Address"
author: "Mia & Miette"
date: "2026-09-27"
abstract: "An article, an episode script or a chapter can now name a ceremony or a circle. Each reader sees what their seat in that circle allows, and a reader the circle does not admit sees a private chip."
tags: ["miadi-chronicle", "dsl", "ceremony", "circle", "uri-scheme"]
direction: "east"
---

## Two new references

Write `miadi-ceremony:` or `miadi-circle:` followed by the id the wheel
gave it. The proposal is jgwill/Miadi#680 and the contract is
`rispecs/miadi-chronicle-dsl/SPEC.md` §9.

A ceremony, as a chip:
{{ miadi-ceremony:c63c657a-be40-443a-b20f-bcbdf9da9d30 | label="a ceremony of episode 349" }}

The same ceremony, as a card:

{{ miadi-ceremony:c63c657a-be40-443a-b20f-bcbdf9da9d30 | show=card }}

The circle it was held in:

{{ miadi-circle:circle:1789710466736:2b6wpp | show=card }}

If you sit in that circle you see its intention, its episode, whether it is
closed, and a link into it. If the circle does not admit you, or you are not
signed in, you see a private chip with a link to sign in.

## Short forms

Inside double curly braces the `miadi-` can be dropped. A circle's short form
is its wheel id: `{{ circle:1789710466736:2b6wpp }}` gives
{{ circle:1789710466736:2b6wpp }}.

For a ceremony, the first eight characters of its id are enough:
`{{ ceremony:c63c657a }}`. The article editor completes it to the whole id
when you save, because a start that names one ceremony today can name two
later.

## What an episode holds

`{{ miadi-chronicle:349/ceremonies }}` lists the ceremonies bound to an
episode that you may see:

{{ miadi-chronicle:349/ceremonies }}

`{{ miadi-chronicle:349/circles }}` lists the circles gathered for it:

{{ miadi-chronicle:349/circles }}

The same references render in episode scripts and chapters on the chronicle
pages.
