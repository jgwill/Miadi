/**
 * Client-side authentication utilities for API requests
 */

// Get authentication token for client-side requests
function getAuthToken(): string {
  // Try to get from environment first (for server-side rendering)
  if (typeof window === 'undefined') {
    return process.env.NEXT_PUBLIC_ITERAX_TOKEN || '';
  }
  
  // For client-side, check localStorage first, then fallback to env
  const stored = localStorage.getItem('iterax_token');
  if (stored) {
    return stored;
  }
  
  return process.env.NEXT_PUBLIC_ITERAX_TOKEN || '';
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
    localStorage.setItem('iterax_token', token);
  }
}

// Clear authentication token
export function clearAuthToken(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('iterax_token');
  }
}

// Check if we have a valid token
export function hasAuthToken(): boolean {
  return getAuthToken().length > 0;
}
