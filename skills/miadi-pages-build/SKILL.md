---
name: miadi-pages-build
description: Repair GitHub Pages and Jekyll builds for docs.miadi.jgwill.com, including _config.yml, Liquid syntax errors, and literal JSX or reference examples in published Markdown.
---

# Keep the agent documentation published

The Pages source is the root of main. Package documentation, foundations, and the root
llms.txt and llms-full.txt are intentionally published. See jgwill/Miadi#1380.

1. Read the failed Pages build log and identify the exact file and error.
2. Decide whether the file belongs on the public site. Repair syntax and encoding in public
   documents. Add a narrowly scoped exclusion for a nonpublic input if necessary.
3. Jekyll processes Liquid even inside Markdown code samples. For a document containing
   literal JSX or Miadi reference syntax, protect the affected Markdown with Liquid's raw
   and endraw tags, each inside an HTML comment so GitHub's Markdown renderer hides them.
   See `packages/companion-ui/README.md` for a working example. Keep the actual examples intact.
4. Build a clean copy of tracked main with the same `ghcr.io/actions/jekyll-build-pages`
   image version reported in the failing workflow. The build for #1380 used v1.0.13
   (Jekyll 3.10.0 and github-pages 232). Check the build log for further syntax errors.
5. Verify that the repaired pages are emitted and the generated agent indexes match the
   source. After pushing, verify the Pages workflow and the public documentation URLs.

Avoid broad new exclusions to silence warnings or repair code samples in published pages.
The incident in #1380 was an unterminated Liquid variable in a JSX example in a package
README. Keeping the README published preserves its availability to agents.
