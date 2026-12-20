import assert from "node:assert/strict";

export async function mockedResponses(page, origin, responses = [], errors) {
  const waiting = responses.map(() => Promise.withResolvers());
  const sent = new Set();
  let next = 0;
  if (responses.length)
    await page.route("**/api/**", async (route) => {
      const req = route.request();
      const index = next++;
      const expected = responses[index];
      if (
        !expected ||
        req.method() !== "GET" ||
        req.url() !== new URL(expected.path, origin).href
      ) {
        errors.push("Unexpected request " + req.method() + " " + req.url());
        return route.abort();
      }
      waiting[index].resolve(route);
    });
  return {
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
        await route.fulfill({ json: responses[index].body });
        sent.add(index);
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
