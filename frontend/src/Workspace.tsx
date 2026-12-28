import React, { useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Users,
  Building2,
  FolderKanban,
  CircleCheckBig,
  ListTodo,
  Search,
  CalendarDays,
  GripVertical,
  ChevronRight,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import {
  DndContext,
  useDraggable,
  useDroppable,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  pointerWithin,
  rectIntersection,
} from "@dnd-kit/core";
import { motion } from "motion/react";
import {
  Data,
  Kind,
  Modal,
  Page,
  Row,
  date,
  find,
  initials,
  states,
  colors,
} from "./data";

type Props = { data: Data; open: (modal: Modal) => void };
export function Avatar({ name }: { name: string }) {
  return (
    <span className={"avatar tone" + (name.charCodeAt(0) % 5)}>
      {initials(name)}
    </span>
  );
}
export function Badge({ status }: { status: string }) {
  return (
    <span
      className="badge"
      style={{ "--tone": colors[status] } as React.CSSProperties}
    >
      <i />
      {status}
    </span>
  );
}
function ago(value: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(value + "Z")) / 60000),
  );
  return minutes < 1
    ? "Just now"
    : minutes < 60
      ? minutes + "m ago"
      : minutes < 1440
        ? Math.floor(minutes / 60) + "h ago"
        : Math.floor(minutes / 1440) + "d ago";
}
export function Overview({
  data,
  open,
  go,
}: { go: (p: Page) => void } & Props) {
  const { projects, companies, tasks, clients } = data;
  const breakdown = states.projects.map((name) => ({
    name,
    value: projects.filter((r) => r.status === name).length,
  }));
  const metrics: [string, number, typeof Users, Kind][] = [
    ["Total clients", clients.length, Users, "clients"],
    [
      "Active companies",
      companies.filter((r) => r.status === "Active").length,
      Building2,
      "companies",
    ],
    ["Active projects", breakdown[0].value, FolderKanban, "projects"],
    ["Completed projects", breakdown[1].value, CircleCheckBig, "projects"],
    [
      "Pending tasks",
      tasks.filter((r) => r.status !== "Completed").length,
      ListTodo,
      "tasks",
    ],
  ];
  return (
    <>
      <section className="metrics">
        {metrics.map(([text, count, Icon, page], i) => (
          <button
            className={"panel metric tone" + i}
            onClick={() => go(page)}
            key={text}
          >
            <span>
              <Icon size={19} />
            </span>
            <ArrowUpRight className="corner" size={16} />
            <strong>{count}</strong>
            {text}
          </button>
        ))}
      </section>
      <div className="split">
        <section className="panel">
          <h2>Project status</h2>
          <div className="chart">
            <div className="donut">
              {projects.length > 0 && (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={breakdown.filter((b) => b.value)}
                      dataKey="value"
                      startAngle={90}
                      endAngle={-270}
                      innerRadius="74%"
                      outerRadius="98%"
                      paddingAngle={3}
                      cornerRadius={5}
                      stroke="none"
                      animationDuration={700}
                      isAnimationActive={
                        !matchMedia("(prefers-reduced-motion: reduce)").matches
                      }
                    >
                      {breakdown
                        .filter((b) => b.value)
                        .map((b) => (
                          <Cell key={b.name} fill={colors[b.name]} />
                        ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: "var(--surface)",
                        borderRadius: 12,
                        border: 0,
                      }}
                      itemStyle={{ color: "var(--text)" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
              <div>
                <strong>{projects.length}</strong>Total projects
              </div>
            </div>
            <div className="legend">
              {breakdown.map((b) => (
                <div key={b.name}>
                  <i style={{ background: colors[b.name] }} />
                  {b.name}
                  <b>{b.value}</b>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="panel">
          <h2>Recent activity</h2>
          <div className="activity">
            {data.activity.slice(0, 4).map((a) => {
              const name = find(data.users, a.actor_id)?.name || "Member";
              return (
                <div key={a.id}>
                  <Avatar name={name} />
                  <span className="truncate" title={a.message}>
                    <b>{name}</b> {a.message}
                  </span>
                  <small>{ago(a.created)}</small>
                </div>
              );
            })}
            {!data.activity.length && <p>New activity will appear here.</p>}
          </div>
        </section>
      </div>
      <section className="panel tablepanel">
        <h2>
          Upcoming deadlines
          <button className="link" onClick={() => go("projects")}>
            All projects <ArrowRight size={15} />
          </button>
        </h2>
        <Table
          kind="projects"
          data={data}
          open={open}
          rows={projects
            .filter((p) => p.status !== "Completed")
            .sort((a, b) => a.deadline!.localeCompare(b.deadline!))
            .slice(0, 5)}
        />
      </section>
    </>
  );
}

function Table({
  kind,
  rows,
  data,
  open,
}: Props & { kind: Kind; rows: Row[] }) {
  const project = kind === "projects",
    client = kind === "clients";
  if (!rows.length) return <div className="empty">No records to display</div>;
  return (
    <div className="overflow-x-auto">
      <table className={project ? "project-table" : "contact-table"}>
        <thead>
          <tr>
            {(project
              ? [
                  "Project",
                  "Client",
                  "Status",
                  "Progress",
                  "Deadline",
                  "Lead",
                  "",
                ]
              : [
                  "Name",
                  client ? "Company" : "Clients",
                  "Email",
                  "Phone",
                  "Status",
                  "Projects",
                  "",
                ]
            ).map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const owner = find(data.users, r.owner_id);
            const ids = client
              ? [r.id]
              : data.clients
                  .filter((c) => c.company_id === r.id)
                  .map((c) => c.id);
            return (
              <tr key={r.id} onClick={() => open({ kind, row: r, view: true })}>
                <td>
                  <button className="font-semibold">
                    <Avatar name={r.name} />
                    {r.name}
                  </button>
                </td>
                {project ? (
                  <>
                    <td>{find(data.clients, r.client_id)?.name}</td>
                    <td>
                      <Badge status={r.status} />
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="bar">
                          <div style={{ width: r.progress + "%" }} />
                        </div>
                        {r.progress}%
                      </div>
                    </td>
                    <td>{date(r.deadline)}</td>
                    <td title={owner?.name}>
                      <Avatar name={owner!.name} />
                    </td>
                  </>
                ) : (
                  <>
                    <td>
                      {client
                        ? find(data.companies, r.company_id)?.name
                        : ids.length}
                    </td>
                    <td>{r.email}</td>
                    <td>{r.phone}</td>
                    <td>
                      <Badge status={r.status} />
                    </td>
                    <td>
                      {
                        data.projects.filter((p) => ids.includes(p.client_id!))
                          .length
                      }
                    </td>
                  </>
                )}
                <td>
                  <ChevronRight size={16} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Task({ row, data, open }: Props & { row: Row }) {
  const { setNodeRef, attributes, listeners, transform, isDragging } =
    useDraggable({ id: row.id });
  const name = find(data.users, row.owner_id)!.name;
  return (
    <div
      ref={setNodeRef}
      style={
        transform
          ? {
              position: "relative",
              zIndex: 5,
              transform:
                "translate3d(" + transform.x + "px," + transform.y + "px,0)",
            }
          : {}
      }
    >
      <motion.article layout={!isDragging} className="panel task">
        <div className="flex items-center justify-between">
          <small className={row.priority}>{row.priority}</small>
          <button
            className="touch-none cursor-grab p-1"
            aria-label={"Move " + row.name}
            {...attributes}
            {...listeners}
          >
            <GripVertical size={18} />
          </button>
        </div>
        <button
          className="block w-full text-left!"
          onClick={() => open({ kind: "tasks", row, view: true })}
        >
          <b>{row.name}</b>
          <p>{find(data.projects, row.project_id)?.name}</p>
        </button>
        <footer title={name}>
          <CalendarDays size={14} />
          {date(row.deadline)}
          <Avatar name={name} />
        </footer>
      </motion.article>
    </div>
  );
}
function Column({
  status,
  items,
  ...props
}: Props & { status: string; items: Row[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} className={"column " + (isOver ? "over" : "")}>
      <h2>
        <Badge status={status} />
        {items.length}
      </h2>
      {items.map((r) => (
        <Task key={r.id} row={r} {...props} />
      ))}
      {!items.length && <div className="empty">Drop a task here</div>}
    </section>
  );
}
export function Records({
  kind,
  move,
  ...props
}: Props & { kind: Kind; move: (row: Row, status: string) => void }) {
  const [q, search] = useState(""),
    [status, filter] = useState("");
  const { data } = props;
  const rows = data[kind].filter(
    (r) =>
      (!status || r.status === status) &&
      [
        r.name,
        r.phone,
        r.email,
        find(data.companies, r.company_id)?.name,
        find(data.clients, r.client_id)?.name,
        find(data.projects, r.project_id)?.name,
        find(data.users, r.owner_id)?.name,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor),
  );
  return (
    <>
      <div className="tools">
        <label>
          <Search size={17} />
          <input
            aria-label="Search"
            placeholder={"Search " + kind + "…"}
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {kind !== "tasks" && (
          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All statuses</option>
            {states[kind].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
      </div>
      {kind === "tasks" ? (
        <DndContext
          sensors={sensors}
          collisionDetection={(args) =>
            args.pointerCoordinates
              ? pointerWithin(args)
              : rectIntersection(args)
          }
          onDragEnd={({ active, over }) => {
            const row = find(rows, Number(active.id));
            if (row && over && over.id !== row.status)
              move(row, String(over.id));
          }}
        >
          <div className="board">
            {states.tasks.map((s) => (
              <Column
                key={s}
                status={s}
                items={rows.filter((r) => r.status === s)}
                {...props}
              />
            ))}
          </div>
        </DndContext>
      ) : (
        <section className="panel tablepanel">
          <Table rows={rows} kind={kind} {...props} />
        </section>
      )}
    </>
  );
}
