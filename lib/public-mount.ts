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

/** For a page load the app starts itself: window.location.assign(mountedPath("/me")). */
export function mountedPath(path: string): string {
  if (typeof window === "undefined") return path;
  return withMount(path, getPublicMountPrefix(window.location.pathname), window.location.origin);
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
  window.fetch = (input, init) => {
    if (typeof input === "string") return nativeFetch(mounted(input), init);
    if (input instanceof URL) return nativeFetch(mounted(input.href), init);
    return input.url === mounted(input.url) ? nativeFetch(input, init) : nativeFetch(new Request(mounted(input.url), input), init);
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
