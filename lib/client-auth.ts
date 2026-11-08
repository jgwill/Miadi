/**
 * Client-side authentication utilities for API requests.
 *
 * A page reads as the person signed in at /me: the browser sends the
 * `miadi_identity` cookie with every same-origin fetch, and the route decides
 * what that person's role may read. An operator who pasted a token into a
 * page's token box still sends it as a Bearer header. There is no token built
 * into the page any more (jgwill/Miadi#712): it was served to every visitor.
 */

// The token a person stored in this browser, or "" when there is none.
function getAuthToken(): string {
  if (typeof window === 'undefined') return '';

  const stored = localStorage.getItem('miadi_api_token');
  if (stored) {
    return stored;
  }

  // A browser that stored a token under the old key keeps it, once: carry it
  // over rather than silently signing the person out mid-refactor.
  const legacy = localStorage.getItem('iterax_token');
  if (legacy) {
    localStorage.setItem('miadi_api_token', legacy);
    localStorage.removeItem('iterax_token');
    return legacy;
  }

  return '';
}

// Authenticated fetch wrapper: the stored token when there is one, the cookie always.
export async function authenticatedFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();
  const headers = token
    ? { ...options.headers, 'Authorization': `Bearer ${token}` }
    : options.headers;

  return fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers,
  });
}

// Set authentication token (for when user provides it)
export function setAuthToken(token: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('miadi_api_token', token);
  }
}

// Clear authentication token
export function clearAuthToken(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('miadi_api_token');
  }
}

// Check if we have a stored token
export function hasAuthToken(): boolean {
  return getAuthToken().length > 0;
}
