import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import {
  PanelLeft,
  Menu,
  LayoutDashboard,
  Building2,
  Users,
  FolderKanban,
  ListTodo,
  Settings2,
  Sun,
  Moon,
  LogOut,
  Plus,
  ChevronRight,
  ChevronDown,
  CalendarDays,
} from "lucide-react";
import {
  api,
  ApiError,
  Data,
  errorText,
  Modal,
  Page,
  Row,
  single,
  titles,
} from "./data";
import { Auth, Brand, Editor, Settings } from "./Forms";
import { Avatar, Overview, Records } from "./Workspace";
import "@fontsource-variable/inter/index.css";
import "./styles.css";

const cache = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const navigation = {
  overview: LayoutDashboard,
  clients: Users,
  companies: Building2,
  projects: FolderKanban,
  tasks: ListTodo,
  settings: Settings2,
};
function App() {
  const [dark, setDark] = useState(localStorage.theme === "dark");
  const [page, setPage] = useState<Page>("overview");
  const [mini, collapse] = useState(false),
    [mobile, drawer] = useState(false),
    [menu, toggle] = useState(false);
  const [modal, open] = useState<Modal>(),
    [error, fail] = useState("");
  const {
    data,
    isPending,
    error: problem,
    refetch,
  } = useQuery<Data>({
    queryKey: ["workspace"],
    queryFn: () => api("workspace"),
  });
  useEffect(() => {
    document.documentElement.dataset.theme = localStorage.theme = dark
      ? "dark"
      : "light";
  }, [dark]);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        drawer(false);
        toggle(false);
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  function theme() {
    setDark(!dark);
  }
  function go(p: Page) {
    setPage(p);
    drawer(false);
    toggle(false);
    fail("");
    window.scrollTo(0, 0);
  }
  async function logout() {
    try {
      await api("logout", "POST");
      go("overview");
      open(undefined);
      cache.resetQueries({ queryKey: ["workspace"] });
    } catch (e) {
      fail(errorText(e));
    }
  }
  async function move(row: Row, status: string) {
    const { id, ...body } = row;
    fail("");
    cache.setQueryData<Data>(
      ["workspace"],
      (old) =>
        old && {
          ...old,
          tasks: old.tasks.map((t) => (t.id === id ? { ...t, status } : t)),
        },
    );
    try {
      await api("tasks/" + id, "PUT", { ...body, status });
    } catch (e) {
      fail(errorText(e));
    }
    await refetch();
  }
  if (isPending)
    return (
      <main className="skeleton">
        {[1, 2, 3].map((i) => (
          <div key={i} />
        ))}
      </main>
    );
  if (problem instanceof ApiError && problem.status === 401)
    return (
      <Auth
        refresh={() => {
          go("overview");
          open(undefined);
          refetch();
        }}
      />
    );
  if (!data)
    return (
      <main className="auth">
        <button className="secondary" onClick={() => refetch()}>
          Connection failed · Retry
        </button>
      </main>
    );
  const { me } = data;
  const create =
    page === "overview"
      ? me.role === "Admin"
        ? "projects"
        : "tasks"
      : page === "settings"
        ? null
        : page;
  const Theme = dark ? Sun : Moon;
  return (
    <div
      className={"shell " + (mini ? "mini " : "") + (mobile ? "mobile" : "")}
    >
      {mobile && (
        <button
          className="shade"
          aria-label="Close navigation"
          onClick={() => drawer(false)}
        />
      )}
      <aside>
        <Brand />
        <nav>
          {(Object.keys(navigation) as Page[]).map((p) => {
            const Icon = navigation[p];
            return (
              <React.Fragment key={p}>
                {(p === "overview" || p === "settings") && (
                  <small>{p === "overview" ? "Workspace" : "Account"}</small>
                )}
                <button
                  title={titles[p]}
                  className={page === p ? "active" : ""}
                  onClick={() => go(p)}
                >
                  <Icon size={19} />
                  <span>{titles[p]}</span>
                </button>
              </React.Fragment>
            );
          })}
        </nav>
        <button
          className="account"
          title="Profile"
          onClick={() => go("settings")}
        >
          <Avatar name={me.name} />
          <span className="truncate">
            {me.name}
            <small>{me.role}</small>
          </span>
        </button>
      </aside>
      <div className="body">
        <header>
          <button
            aria-label="Collapse navigation"
            className="wide"
            onClick={() => collapse(!mini)}
          >
            <PanelLeft />
          </button>
          <button
            aria-label="Open navigation"
            className="narrow"
            onClick={() => drawer(true)}
          >
            <Menu />
          </button>
          <span className="truncate">{data.workspace}</span>
          <ChevronRight size={14} />
          <b>{titles[page]}</b>
          <button className="ml-auto" aria-label="Change theme" onClick={theme}>
            <Theme />
          </button>
          <button
            className="profile"
            aria-label="Account menu"
            onClick={() => toggle(!menu)}
          >
            <Avatar name={me.name} />
            <ChevronDown size={15} />
          </button>
          {menu && (
            <>
              <button
                className="dismiss"
                aria-label="Close menu"
                onClick={() => toggle(false)}
              />
              <motion.div
                className="panel popup"
                initial={{ y: -6, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
              >
                <button onClick={() => go("settings")}>
                  <Settings2 size={16} />
                  Settings
                </button>
                <button onClick={logout}>
                  <LogOut size={16} />
                  Sign out
                </button>
              </motion.div>
            </>
          )}
        </header>
        <motion.main
          key={page}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div className="heading">
            <h1>{page === "overview" ? "Dashboard" : titles[page]}</h1>
            {page === "overview" && (
              <span className="today">
                <CalendarDays size={16} />
                {new Date().toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            )}
            {create && (me.role === "Admin" || create === "tasks") && (
              <button
                className="primary"
                onClick={() => open({ kind: create })}
              >
                <Plus size={17} />
                New {single[create]}
              </button>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          {page === "overview" ? (
            <Overview data={data} go={go} open={open} />
          ) : page === "settings" ? (
            <Settings data={data} refresh={refetch} theme={theme} />
          ) : (
            <Records kind={page} data={data} open={open} move={move} />
          )}
        </motion.main>
      </div>
      {modal && (
        <Editor
          key={JSON.stringify(modal)}
          modal={modal}
          data={data}
          open={open}
          close={() => open(undefined)}
          refresh={refetch}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={cache}>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </QueryClientProvider>,
);
