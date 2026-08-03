import { publicReaderToken } from "@/lib/api-tokens";

/**
 * Client-side authentication utilities for API requests
 */

// Get authentication token for client-side requests
function getAuthToken(): string {
  // Try to get from environment first (for server-side rendering)
  if (typeof window === 'undefined') {
    return publicReaderToken();
  }
  
  // For client-side, check localStorage first, then fallback to env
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

  return publicReaderToken();
}

// Authenticated fetch wrapper
export async function authenticatedFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();
  
  const headers = {
    ...options.headers,
    'Authorization': `Bearer ${token}`,
  };
  
  return fetch(url, {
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

// Check if we have a valid token
export function hasAuthToken(): boolean {
  return getAuthToken().length > 0;
}
