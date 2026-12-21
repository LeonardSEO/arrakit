import { createElement } from "react";
import { render, cleanup } from "@testing-library/react";
import { getByRole } from "@testing-library/dom";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { expect, it } from "vitest";
import { discover, featureId } from "@arrakit/core";
import { assert, property, string } from "fast-check";

it("keeps route identifiers inside a single path segment", () => {
  assert(property(string(), (value) => !featureId.test("orders/" + value)));
  expect(discover({}, {})).toEqual([]);
});

it("renders data from an isolated test endpoint", async () => {
  const server = setupServer(
    http.get("https://example.test/title", () => HttpResponse.text("Example")),
  );
  server.listen({ onUnhandledRequest: "error" });
  try {
    const title = await (await fetch("https://example.test/title")).text();
    const { container } = render(createElement("h1", null, title));
    expect(getByRole(container, "heading").textContent).toBe("Example");
  } finally {
    cleanup();
    server.close();
  }
});
