// The stylesheet is authored once, in @miadi/annotate-core. This package ships
// a copy at build time so `@miadi/annotate-ui/styles.css` works for a host that
// installs only the React package.
import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const source = require.resolve("@miadi/annotate-core/styles.css");
await mkdir(new URL("../dist/", import.meta.url), { recursive: true });
await copyFile(source, new URL("../dist/annotator.css", import.meta.url));
