export const kinds = ["companies", "clients", "projects", "tasks"] as const;
export type Kind = (typeof kinds)[number];
export type Page = Kind | "overview" | "settings";
export const titles = {
  overview: "Overview",
  companies: "Companies",
  clients: "Clients",
  projects: "Projects",
  tasks: "Tasks",
  settings: "Settings",
};
export const single = {
  companies: "company",
  clients: "client",
  projects: "project",
  tasks: "task",
};
export const states = {
  clients: ["Active", "Inactive"],
  companies: ["Active", "Inactive"],
  projects: ["In progress", "Completed", "Planning", "On hold"],
  tasks: ["To do", "In progress", "Completed"],
};
export const colors: Record<string, string> = {
  "In progress": "#6864f6",
  Completed: "#16b997",
  Planning: "#38bdf8",
  "On hold": "#f4ac43",
  "To do": "#94a3b8",
  Active: "#16b997",
  Inactive: "#94a3b8",
};
export type Person = { id: number; name: string; email: string; role: string };
export type Row = {
  id: number;
  name: string;
  status: string;
  email?: string;
  phone?: string;
  company_id?: number;
  client_id?: number;
  project_id?: number;
  owner_id?: number;
  deadline?: string;
  progress?: number;
  priority?: string;
};
export type Data = Record<Kind, Row[]> & {
  me: Person;
  users: Person[];
  workspace: string;
  activity: {
    id: number;
    actor_id: number;
    message: string;
    created: string;
  }[];
};
export type Modal = { kind: Kind; row?: Row; view?: boolean; remove?: boolean };
export const find = <T extends { id: number }>(rows: T[], id?: number) =>
  rows.find((r) => r.id === id);
export const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
export const date = (value?: string) =>
  new Date(value + "T00:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api(path: string, method = "GET", body?: unknown) {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-ClientOps": "1" },
    body: JSON.stringify(body),
  });
  if (res.status === 204) return;
  const data = await res.json().catch(() => ({ detail: "Server unavailable" }));
  if (!res.ok) throw new ApiError(data.detail, res.status);
  return data;
}
export const values = (form: HTMLFormElement) =>
  Object.fromEntries(new FormData(form)) as Record<string, string>;
export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "Please try again";
