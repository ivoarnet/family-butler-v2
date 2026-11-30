import type { StudyTest, StudyTestFields } from "./types";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export class StudyPlannerRequestError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export function createStudyPlannerClient(householdId: string, accessToken: string, signal: AbortSignal) {
  const base = `${API_BASE_URL}/api/households/${encodeURIComponent(householdId)}/study-planner`;
  const request = async <T>(method = "GET", body?: unknown): Promise<T> => {
    const response = await fetch(base, {
      method,
      signal,
      headers: {
        Authorization: ["Bearer", accessToken].join(" "),
        "x-supabase-auth-token": accessToken,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok) {
      let message = `Study planner request failed (${response.status}). Please try again.`;
      try {
        const payload = await response.json();
        if (typeof payload.error === "string") message = payload.error;
        else if (typeof payload.message === "string") message = payload.message;
      } catch { /* Unavailable services may return HTML instead of JSON. */ }
      throw new StudyPlannerRequestError(message, response.status);
    }
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  };
  return {
    read: () => request<{ tests: StudyTest[] }>(),
    create: (id: string, fields: StudyTestFields) => request<{ ok: true; id: string }>("POST", { id, ...fields }),
    edit: (test: StudyTest, fields: StudyTestFields) =>
      request<{ ok: true; id: string }>("PUT", { id: test.id, revision: test.revision, ...fields }),
    remove: (test: StudyTest) => request<{ ok: true; id: string }>("DELETE", { id: test.id, revision: test.revision }),
  };
}
