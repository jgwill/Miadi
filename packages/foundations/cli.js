#!/usr/bin/env node
// miadi-foundations — browse the bundled foundation packets and skills.
import {
  listFoundations, readFoundationFile, listSkills, getSkill, loadManifest,
} from "./index.js";

const [cmd, ...args] = process.argv.slice(2);

function usage() {
  console.log(`miadi-foundations <command>
  list                 list foundation packets and the fields they ground
  show <slug> [file]   print a packet file (default: README.md)
  skills               list bundled skills
  skill <slug>         print a skill's SKILL.md
  manifest             print the raw bundle manifest`);
}

switch (cmd) {
  case "list":
    for (const f of listFoundations()) {
      console.log(f.fields.length ? `${f.slug}  — ${f.fields.join(", ")}` : f.slug);
    }
    break;
  case "show": {
    if (!args[0]) { usage(); process.exit(2); }
    process.stdout.write(readFoundationFile(args[0], args[1] || "README.md"));
    break;
  }
  case "skills":
    for (const s of listSkills()) console.log(s.slug);
    break;
  case "skill":
    if (!args[0]) { usage(); process.exit(2); }
    process.stdout.write(getSkill(args[0]));
    break;
  case "manifest":
    console.log(JSON.stringify(loadManifest(), null, 2));
    break;
  default:
    usage();
    process.exit(cmd ? 2 : 0);
}
