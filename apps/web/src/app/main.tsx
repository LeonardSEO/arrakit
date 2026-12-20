import { StrictMode, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Link,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { discover } from "@arrakit/core";
import "./base.css";

const features = discover(
  import.meta.glob("../features/*/entrypoint.ts", { eager: true, import: "default" }),
  import.meta.glob<{ default: ComponentType }>("../features/*/view.tsx"),
);

function Shell() {
  return (
    <main>
      <Outlet />
    </main>
  );
}

function Home() {
  return (
    <>
      <h1>Arrakit</h1>
      {features.length > 0 && (
        <nav aria-label="Features">
          <ul>
            {features.map(({ id, title }) => (
              <li key={id}>
                <Link to={"/" + id}>{title}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}

const root = createRootRoute({
  component: Shell,
  notFoundComponent: () => <h1>Page not found</h1>,
});
const routeTree = root.addChildren([
  createRoute({ getParentRoute: () => root, path: "/", component: Home }),
  ...features.map(({ id, load }) =>
    createRoute({
      getParentRoute: () => root,
      path: "/" + id,
      component: lazyRouteComponent(load),
      pendingComponent: () => <p role="status">Loading…</p>,
      errorComponent: () => (
        <p role="alert">
          Could not open this page. <a href="/">Return home</a>
        </p>
      ),
    }),
  ),
]);
const router = createRouter({ routeTree });
const element = document.getElementById("root");
if (!element) throw Error("Provide #root in index.html");
createRoot(element).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
