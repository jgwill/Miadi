# Keep the resolver handoff Markdown compatible with GitHub Pages

In the next v0 export, preserve the literal reference examples in
`CHRONICLE-RESOLVER-HANDOFF.md`. Its double-braced Miadi reference directive is documentation
and must survive the factory's Jekyll Pages build literally.

After the document's first heading, add an HTML comment containing a Liquid raw tag:

```markdown
<!-- {% raw %} -->
```

At the end of the document add the matching comment:

```markdown
<!-- {% endraw %} -->
```

Keep the handoff text and examples intact. These comments are hidden by Markdown renderers.
This is a documentation-only change for jgwill/Miadi#1380.
