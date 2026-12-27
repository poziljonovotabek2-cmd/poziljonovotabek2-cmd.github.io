import { normalise, type Content } from "./content";

const TIMEOUT_MS = 12_000;

export async function fetchContent(signal: AbortSignal): Promise<Content> {
  const res = await fetch("/api/content", {
    signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return normalise(await res.json());
}

export interface ContactInput { name: string; email: string; message: string; website: string }
export type ContactField = "name" | "email" | "message";
export type ContactResult =
  | { kind: "sent" }
  | { kind: "invalid"; fields: ContactField[] }
  | { kind: "limited"; retryAfterSeconds: number | null }
  | { kind: "too-large" }
  | { kind: "failed" };

const FIELDS: readonly ContactField[] = ["name", "email", "message"];

function invalidFields(body: unknown): ContactField[] {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (!Array.isArray(detail)) return [];
  const named = detail.flatMap((d: { loc?: unknown }) => (Array.isArray(d?.loc) ? d.loc : []));
  return FIELDS.filter((f) => named.includes(f));
}

export async function sendContact(input: ContactInput): Promise<ContactResult> {
  try {
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return { kind: "sent" };
    if (res.status === 422) {
      const fields = invalidFields(await res.json().catch(() => null));
      return fields.length ? { kind: "invalid", fields } : { kind: "failed" };
    }
    if (res.status === 413) return { kind: "too-large" };
    if (res.status === 429) {
      const seconds = Number(res.headers.get("Retry-After"));
      return { kind: "limited", retryAfterSeconds: seconds > 0 ? seconds : null };
    }
    return { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}
