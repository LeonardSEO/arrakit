import assert from "node:assert/strict";

export function mockedResponses(origin, responses = [], log) {
  const waiting = responses.map(() => Promise.withResolvers());
  const sent = new Set(),
    faults = new Map(),
    browserMessages = [];
  let next = 0;
  async function attach(ctx) {
    ctx.on("requestfailed", (req) => {
      const event = {
        url: req.url(),
        error: req.failure()?.errorText,
        expected: faults.get(req)?.abort === true,
      };
      log.networkErrors.push(event);
      if (!event.expected) log.errors.push(event.url + " " + event.error);
    });
    ctx.on("response", (response) => {
      const status = response.status();
      if (status < 400) return;
      const event = {
        url: response.url(),
        status,
        expected: faults.get(response.request())?.status === status,
      };
      log.networkErrors.push(event);
      if (!event.expected) log.errors.push(event.url + " " + status);
    });
    ctx.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const { url } = msg.location();
      const entry = { url, message: msg.text(), expected: false };
      log.consoleErrors.push(entry);
      const index = browserMessages.findIndex(
        (f) => f.url === url && msg.text().startsWith(f.prefix),
      );
      if (index === -1) log.errors.push(entry.message);
      else {
        browserMessages.splice(index, 1);
        entry.expected = true;
      }
    });
    await ctx.route("**/*", (route) => {
      const req = route.request();
      const uri = new URL(req.url());
      if (uri.origin !== new URL(origin).origin) {
        log.errors.push("Unexpected external request " + req.url());
        return route.abort();
      }
      if (!responses.length || !uri.pathname.startsWith("/api/")) return route.continue();
      const index = next++;
      const expected = responses[index];
      if (
        !expected ||
        req.method() !== (expected.method ?? "GET") ||
        req.url() !== new URL(expected.path, origin).href
      ) {
        log.errors.push("Unexpected request " + req.method() + " " + req.url());
        return route.abort();
      }
      waiting[index].resolve(route);
    });
  }
  return {
    attach,
    async respond(number) {
      const index = number - 1;
      assert.ok(waiting[index] && !sent.has(index), "Unknown or repeated response " + number);
      let timeout;
      try {
        const route = await Promise.race([
          waiting[index].promise,
          new Promise((_, reject) => {
            timeout = setTimeout(
              () => reject(Error("No request observed for response " + number)),
              5000,
            );
          }),
        ]);
        const request = route.request();
        const response = responses[index];
        if (response.abort || response.status >= 400) {
          faults.set(request, response);
          browserMessages.push({
            url: request.url(),
            prefix:
              "Failed to load resource: " +
              (response.abort
                ? "net::ERR_FAILED"
                : "the server responded with a status of " + response.status + " "),
          });
        }
        if (response.abort) await route.abort("failed");
        else await route.fulfill({ json: response.body, status: response.status ?? 200 });
        sent.add(index);
        return {
          url: request.url(),
          method: request.method(),
          delivery: response.abort ? "aborted" : (response.status ?? 200),
        };
      } finally {
        clearTimeout(timeout);
      }
    },
    finish() {
      assert.equal(sent.size, responses.length, "Every mock response must be consumed");
      assert.equal(next, responses.length, "Unexpected request count");
    },
  };
}
