/**
 * Serving the app under a path on someone else's domain, such as
 * https://gmusicassembly.com/miadi/.
 *
 * The proxy in front removes the path before the request reaches this server,
 * and rewrites what it can see in HTML. It cannot see a route built in the
 * browser (a menu's "/research"), so the browser side puts the path back here.
 * Nothing happens on a page that was not served under a mount.
 */

/** The paths the app is published under. The app has no route of these names. */
export const PUBLIC_MOUNTS = ["/miadi"] as const;

/** The mount this pathname was served under, or "" when it was served at the root. */
export function getPublicMountPrefix(pathname: string): string {
  return PUBLIC_MOUNTS.find((mount) => pathname === mount || pathname.startsWith(`${mount}/`)) ?? "";
}

/**
 * The URL with the mount added when it is a path on this site and lacks it.
 * Anything else comes back unchanged: another origin, a relative path, a
 * fragment, a data: or blob: URL, and a URL that already has the mount.
 */
export function withMount(url: string, mount: string, origin: string): string {
  if (!mount) return url;
  if (url.startsWith("/") && !url.startsWith("//")) {
    return getPublicMountPrefix(url.split(/[?#]/, 1)[0]) ? url : `${mount}${url}`;
  }
  if (!url.startsWith(`${origin}/`)) return url;
  return `${origin}${withMount(url.slice(origin.length), mount, origin)}`;
}

/** The pathname the app's routes know, with any mount removed. */
export function withoutMount(pathname: string): string {
  return pathname.slice(getPublicMountPrefix(pathname).length) || "/";
}

/** For a page load the app starts itself: window.location.assign(mountedPath("/me")). */
export function mountedPath(path: string): string {
  if (typeof window === "undefined") return path;
  return withMount(path, getPublicMountPrefix(window.location.pathname), window.location.origin);
}

const encoder = new TextEncoder();

/**
 * Put the mount in the chunk URLs of a stream. A navigation payload names the
 * chunks of the next page, and the page's runtime waits for each one under the
 * exact URL it was asked for, so the URL has to be right before the runtime
 * reads it. Bytes, because a payload can carry binary parts; the end of each
 * piece is held back in case a match spans two pieces.
 */
export function mountChunkUrls(mount: string): TransformStream<Uint8Array, Uint8Array> {
  // A quote and /_next/, as bytes. A proxy that rewrites this path in JavaScript would
  // otherwise rewrite the search itself, and it would never match.
  const needle = new Uint8Array([34, 47, 95, 110, 101, 120, 116, 47]);
  const quoteLength = 1;
  const mountBytes = encoder.encode(mount);
  const insert = new Uint8Array([needle[0], ...mountBytes, ...needle.slice(quoteLength)]);
  let held = new Uint8Array(0);

  const rewrite = (bytes: Uint8Array, flush: boolean, controller: TransformStreamDefaultController<Uint8Array>) => {
    const out: number[] = [];
    const limit = flush ? bytes.length : Math.max(0, bytes.length - (needle.length - quoteLength));
    let i = 0;
    while (i < limit) {
      if (needle.every((byte, k) => bytes[i + k] === byte)) {
        out.push(...insert);
        i += needle.length;
      } else {
        out.push(bytes[i]);
        i += 1;
      }
    }
    held = bytes.slice(i);
    if (out.length) controller.enqueue(new Uint8Array(out));
  };

  return new TransformStream({
    transform(chunk, controller) {
      const joined = new Uint8Array(held.length + chunk.length);
      joined.set(held);
      joined.set(chunk, held.length);
      rewrite(joined, false, controller);
    },
    flush(controller) {
      rewrite(held, true, controller);
      if (held.length) controller.enqueue(held);
    },
  });
}

function mountNavigationPayload(response: Response, mount: string): Response {
  if (!response.body) return response;
  const rewritten = new Response(response.body.pipeThrough(mountChunkUrls(mount)), response);
  // The router reads both, and a new Response has neither.
  Object.defineProperty(rewritten, "url", { value: response.url });
  Object.defineProperty(rewritten, "redirected", { value: response.redirected });
  return rewritten;
}

const ATTRIBUTES = { a: "href", form: "action", img: "src", audio: "src", video: "src", source: "src" } as const;
const SELECTOR = Object.entries(ATTRIBUTES)
  .map(([tag, attribute]) => `${tag}[${attribute}]`)
  .join(",");

/**
 * Add the mount to everything the browser sends or shows as a path on this
 * site: requests, the address bar, and the links in the page, so that opening
 * a link in a new tab also lands under the mount. Called once, before the app
 * starts (instrumentation-client.ts).
 */
export function installPublicMount(): void {
  const mount = getPublicMountPrefix(window.location.pathname);
  if (!mount) return;
  const origin = window.location.origin;
  const mounted = (url: string) => withMount(url, mount, origin);

  const nativeFetch = window.fetch.bind(window);
  const request = (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === "string") return nativeFetch(mounted(input), init);
    if (input instanceof URL) return nativeFetch(mounted(input.href), init);
    return input.url === mounted(input.url) ? nativeFetch(input, init) : nativeFetch(new Request(mounted(input.url), input), init);
  };
  window.fetch = async (input, init) => {
    const response = await request(input, init);
    return response.headers.get("content-type")?.startsWith("text/x-component") ? mountNavigationPayload(response, mount) : response;
  };

  const nativeOpen = XMLHttpRequest.prototype.open as (this: XMLHttpRequest, ...args: unknown[]) => void;
  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
    nativeOpen.call(this, method, mounted(String(url)), ...rest);
  } as typeof XMLHttpRequest.prototype.open;

  const NativeEventSource = window.EventSource;
  window.EventSource = class extends NativeEventSource {
    constructor(url: string | URL, init?: EventSourceInit) {
      super(mounted(String(url)), init);
    }
  };

  // On the prototype, so a caller that goes to History.prototype directly is covered too.
  for (const method of ["pushState", "replaceState"] as const) {
    const native = History.prototype[method];
    History.prototype[method] = function (this: History, state: unknown, unused: string, url?: string | URL | null) {
      native.call(this, state, unused, url == null ? url : mounted(String(url)));
    };
  }

  const fixElement = (element: Element) => {
    const attribute = ATTRIBUTES[element.localName as keyof typeof ATTRIBUTES];
    const value = attribute && element.getAttribute(attribute);
    if (value && value !== mounted(value)) element.setAttribute(attribute, mounted(value));
  };
  const fixTree = (root: ParentNode) => root.querySelectorAll(SELECTOR).forEach(fixElement);

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") fixElement(record.target as Element);
      record.addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        fixElement(node as Element);
        fixTree(node as Element);
      });
    }
  });
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [...new Set(Object.values(ATTRIBUTES))],
  });
  fixTree(document);
}
