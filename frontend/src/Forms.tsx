import React, { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { X, ArrowRight, Trash2, Pencil } from "lucide-react";
import {
  api,
  Data,
  find,
  Modal,
  values,
  single,
  states,
  errorText,
  Kind,
} from "./data";
import { Avatar } from "./Workspace";

export function Brand() {
  return (
    <div className="brand">
      <img src="/mark.svg" alt="" width={33} />
      <span>ClientOps</span>
    </div>
  );
}
function useSubmit() {
  const [busy, set] = useState(false),
    [error, fail] = useState("");
  async function run(action: () => Promise<void>) {
    if (busy) return;
    set(true);
    fail("");
    try {
      await action();
    } catch (e) {
      fail(errorText(e));
    } finally {
      set(false);
    }
  }
  return { run, busy, alert: error ? <p role="alert">{error}</p> : null };
}
export function Auth({ refresh }: { refresh: () => void }) {
  const [signup, toggle] = useState(false),
    [invited, invite] = useState(false);
  const { run, busy, alert } = useSubmit();
  const config = useQuery({
    queryKey: ["config"],
    queryFn: () => api("config"),
  });
  function start(path: string, data?: unknown) {
    run(async () => {
      await api(path, "POST", data);
      refresh();
    });
  }
  return (
    <main className="auth">
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="panel"
      >
        <Brand />
        <h1>{signup ? "Create your account" : "Welcome back"}</h1>
        <p>
          {signup
            ? "Set up a workspace or join your team."
            : "Sign in to your workspace."}
        </p>
        <form
          key={String(signup)}
          onSubmit={(e) => {
            e.preventDefault();
            start(signup ? "register" : "login", values(e.currentTarget));
          }}
        >
          {signup && (
            <>
              <label>
                Full name
                <input required name="name" maxLength={100} />
              </label>
              <label>
                {invited ? "Invitation code" : "Workspace name"}
                <input
                  key={String(invited)}
                  name={invited ? "invite" : "workspace"}
                  required
                />
              </label>
              <button
                type="button"
                className="link"
                onClick={() => invite(!invited)}
              >
                {invited
                  ? "Create a new workspace"
                  : "I have an invitation code"}
              </button>
            </>
          )}
          <label>
            Email
            <input type="email" name="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              placeholder="At least 10 characters"
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={10}
              maxLength={128}
              required
            />
          </label>
          {alert}
          <button className="primary" disabled={busy}>
            {signup ? "Create account" : "Sign in"}
            <ArrowRight size={16} />
          </button>
        </form>
        <button className="link mx-auto" onClick={() => toggle(!signup)}>
          {signup ? "Back to sign in" : "Create an account"}
        </button>
        {!signup && config.data?.demo && (
          <div className="demo">
            <small>Explore the demo workspace</small>
            <div className="flex gap-3">
              <button
                className="secondary flex-1"
                disabled={busy}
                onClick={() => start("demo/admin")}
              >
                Admin demo
              </button>
              <button
                className="secondary flex-1"
                disabled={busy}
                onClick={() => start("demo/maya")}
              >
                Employee demo
              </button>
            </div>
          </div>
        )}
      </motion.section>
    </main>
  );
}

export function Settings({
  data,
  refresh,
  theme,
}: {
  data: Data;
  refresh: () => void;
  theme: () => void;
}) {
  const { run, busy, alert } = useSubmit();
  const [code, set] = useState(""),
    [saved, save] = useState(false);
  return (
    <div className="settings">
      <section className="panel">
        <h2>Your profile</h2>
        <div className="flex items-center gap-3">
          <Avatar name={data.me.name} />
          {data.me.email} · {data.me.role}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const body = values(e.currentTarget);
            run(async () => {
              await api("profile", "PUT", body);
              refresh();
              save(true);
            });
          }}
        >
          <label>
            Display name
            <input
              name="name"
              defaultValue={data.me.name}
              onChange={() => save(false)}
              required
            />
          </label>
          <button className="primary" disabled={busy}>
            {saved ? "Saved" : "Save changes"}
          </button>
        </form>
        <button className="secondary" onClick={theme}>
          Switch to{" "}
          {document.documentElement.dataset.theme === "dark" ? "light" : "dark"}{" "}
          mode
        </button>
      </section>
      {data.me.role === "Admin" && (
        <section className="panel">
          <h2>Invite an employee</h2>
          <p>
            Share the one-time code privately. It works for this email address
            for 48 hours.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              set("");
              const body = values(e.currentTarget);
              run(async () => set((await api("invites", "POST", body)).code));
            }}
          >
            <label>
              Email
              <input
                name="email"
                type="email"
                required
                onChange={() => set("")}
              />
            </label>
            <button disabled={busy} className="primary">
              Generate code
            </button>
            {code && (
              <label>
                Invitation code
                <input
                  readOnly
                  value={code}
                  onFocus={(e) => e.currentTarget.select()}
                />
              </label>
            )}
          </form>
        </section>
      )}
      {alert}
    </div>
  );
}

export function Editor({
  data,
  modal,
  open,
  close,
  refresh,
}: {
  data: Data;
  modal: Modal;
  open: (m: Modal) => void;
  close: () => void;
  refresh: () => void;
}) {
  const { row: r, kind: k, view, remove } = modal;
  const { run, busy, alert } = useSubmit();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const can = data.me.role === "Admin" || k === "tasks";
  const work = k === "projects" || k === "tasks";
  const related: Kind = k === "projects" ? "tasks" : "projects";
  const records =
    k === "clients"
      ? data.projects.filter((p) => p.client_id === r?.id)
      : k === "companies"
        ? data.projects.filter(
            (p) => find(data.clients, p.client_id)?.company_id === r?.id,
          )
        : data.tasks.filter((t) => t.project_id === r?.id);
  const parent =
    k === "clients"
      ? "companies"
      : k === "projects"
        ? "clients"
        : k === "tasks"
          ? "projects"
          : null;
  const missing = parent && !data[parent].length;
  function select(
    label: string,
    name: string,
    list: (string | { id: number; name: string })[],
    value?: string | number,
  ) {
    return (
      <label>
        {label}
        <select name={name} defaultValue={value} required>
          {list.map((item) =>
            typeof item === "string" ? (
              <option key={item}>{item}</option>
            ) : (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ),
          )}
        </select>
      </label>
    );
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = values(e.currentTarget);
    run(async () => {
      await api(
        k + (r ? "/" + r.id : ""),
        remove ? "DELETE" : r ? "PUT" : "POST",
        remove ? undefined : body,
      );
      refresh();
      close();
    });
  }
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="panel"
      >
        <h2>
          {view
            ? r?.name
            : (remove ? "Delete" : r ? "Edit" : "New") + " " + single[k]}
          <button aria-label="Close" onClick={close}>
            <X size={19} />
          </button>
        </h2>
        {missing && parent ? (
          <>
            <p>Add a {single[parent]} first.</p>
            {data.me.role === "Admin" && (
              <button
                className="primary mt-5"
                onClick={() => open({ kind: parent })}
              >
                New {single[parent]}
              </button>
            )}
          </>
        ) : (
          <form onSubmit={submit}>
            {remove ? (
              <p>Delete “{r?.name}”? This action cannot be undone.</p>
            ) : (
              <>
                <fieldset disabled={view}>
                  <label>
                    Name
                    <input
                      name="name"
                      defaultValue={r?.name}
                      required
                      maxLength={100}
                    />
                  </label>
                  {parent &&
                    select(
                      single[parent],
                      single[parent] + "_id",
                      data[parent],
                      r?.client_id ?? r?.company_id ?? r?.project_id,
                    )}
                  {!work ? (
                    <>
                      <label>
                        Email
                        <input
                          type="email"
                          name="email"
                          defaultValue={r?.email}
                          required
                        />
                      </label>
                      <label>
                        Phone
                        <input
                          name="phone"
                          type="tel"
                          minLength={5}
                          maxLength={30}
                          defaultValue={r?.phone}
                          required
                        />
                      </label>
                    </>
                  ) : (
                    <>
                      {select(
                        "Assigned to",
                        "owner_id",
                        data.me.role === "Admin" ? data.users : [data.me],
                        r?.owner_id ?? data.me.id,
                      )}
                      <div className="grid grid-cols-2 gap-3">
                        <label>
                          Deadline
                          <input
                            type="date"
                            name="deadline"
                            defaultValue={r?.deadline}
                            required
                          />
                        </label>
                        {select(
                          "Priority",
                          "priority",
                          ["High", "Medium", "Low"],
                          r?.priority || "Medium",
                        )}
                      </div>
                      {k === "projects" && (
                        <label>
                          Progress (%)
                          <input
                            name="progress"
                            type="number"
                            min="0"
                            max="100"
                            defaultValue={r?.progress ?? 0}
                            required
                          />
                        </label>
                      )}
                    </>
                  )}
                  {select("Status", "status", states[k], r?.status)}
                </fieldset>
                {view && k !== "tasks" && (
                  <section>
                    <b className="capitalize">{related}</b>
                    {!records.length && <p>None yet</p>}
                    {records.map((row) => (
                      <button
                        className="link mt-2"
                        type="button"
                        key={row.id}
                        onClick={() => open({ kind: related, row, view: true })}
                      >
                        {row.name}
                      </button>
                    ))}
                  </section>
                )}
              </>
            )}
            {alert}
            {view ? (
              can && (
                <div className="flex justify-between">
                  <button
                    type="button"
                    className="danger"
                    onClick={() => open({ kind: k, row: r, remove: true })}
                  >
                    <Trash2 size={16} />
                    Delete
                  </button>
                  <button
                    type="button"
                    className="primary"
                    onClick={() => open({ kind: k, row: r })}
                  >
                    <Pencil size={16} />
                    Edit
                  </button>
                </div>
              )
            ) : (
              <button className={remove ? "danger" : "primary"} disabled={busy}>
                {remove
                  ? "Confirm deletion"
                  : r
                    ? "Save changes"
                    : "Create " + single[k]}
              </button>
            )}
          </form>
        )}
      </motion.div>
    </dialog>
  );
}
