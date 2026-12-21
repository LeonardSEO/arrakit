import { lazy, StrictMode, Suspense, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { discover } from "../../../../packages/core/index.js";
import "./styles.css";

const pages = discover(
  import.meta.glob("../features/*/entrypoint.ts", { eager: true, import: "default" }),
  import.meta.glob<{ default: ComponentType }>("../features/*/view.tsx"),
);
const active = location.pathname === "/" ? "dashboard" : location.pathname.slice(1);
const page = pages.find(({ id }) => id === active);
const View = page && lazy(page.load);
const priority = (id: string) => (id === "dashboard" ? 0 : id === "invoices" ? 1 : 2);

function Planner() {
  return (
    <>
      <header>
        <div className="bar">
          <a href="/" className="brand">
            <svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32">
              <rect width="32" height="32" rx="8" fill="#ffd561" />
              <path d="M8 7h5v13h11v5H8zM16 7h8v4h-8zm0 6h8v4h-8z" fill="#152e29" />
            </svg>
            Ledger
          </a>
          <nav aria-label="Workspace">
            {pages
              .toSorted((a, b) => priority(a.id) - priority(b.id))
              .map(({ id, title }) => (
                <a key={id} href={"/" + id} aria-current={active === id ? "page" : undefined}>
                  {title}
                </a>
              ))}
          </nav>
          <span>Local workspace</span>
        </div>
      </header>
      <main>
        <Suspense fallback={<p role="status">Opening workspace…</p>}>
          {View ? <View /> : <h1>Page not found</h1>}
        </Suspense>
      </main>
    </>
  );
}
const root = document.getElementById("root");
if (!root) throw Error("Missing root");
createRoot(root).render(
  <StrictMode>
    <Planner />
  </StrictMode>,
);
