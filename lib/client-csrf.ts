"use client";

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

export function getCsrfToken(): string | null {
  return getCookie("shumai_csrf");
}

export function getCsrfHeaders(): Record<string, string> {
  const token = getCsrfToken();
  return token ? { "x-shumai-csrf": token } : {};
}

export async function apiFetch(
  url: string,
  options?: RequestInit
): Promise<Response> {
  const method = options?.method ?? "GET";
  const headers: Record<string, string> = {
    ...(options?.headers as Record<string, string>),
  };

  if (method !== "GET") {
    const csrfToken = getCsrfToken();
    if (csrfToken) {
      headers["x-shumai-csrf"] = csrfToken;
    }
  }

  return fetch(url, {
    ...options,
    method,
    headers,
  });
}
