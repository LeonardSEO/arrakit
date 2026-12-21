export function resource(load) {
  const listeners = new Set();
  let state = { status: "loading" };
  let active;
  function notify(next) {
    state = next;
    for (const listener of listeners) listener();
  }
  function refresh(replace = false) {
    if (active && !replace) return active.promise;
    const previous = active;
    const controller = new AbortController();
    const promise = Promise.resolve()
      .then(() => {
        controller.signal.throwIfAborted();
        return load(controller.signal);
      })
      .then(
        (data) => finish({ status: "ready", data }),
        (error) => finish({ status: "error", error }),
      );
    function finish(next) {
      if (active?.controller !== controller) return;
      active = undefined;
      notify(next);
    }
    active = { controller, promise };
    previous?.controller.abort();
    if (state.status !== "loading") notify({ status: "loading" });
    return promise;
  }
  return {
    snapshot: () => state,
    refresh,
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1) refresh();
      return () => {
        if (!listeners.delete(listener) || listeners.size) return;
        const pending = active;
        active = undefined;
        pending?.controller.abort();
      };
    },
  };
}

export function readJson(url, decode, signal, attempts = 1) {
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 3)
    throw RangeError("Use 1–3 GET attempts");
  return request(1);
  async function request(index) {
    signal.throwIfAborted();
    const response = await fetch(url, { signal });
    if (response.ok) return decode(await response.json());
    await response.body?.cancel();
    if (index >= attempts || ![502, 503, 504].includes(response.status))
      throw Error("GET failed with status " + response.status);
    await new Promise((resolve, reject) => {
      signal.throwIfAborted();
      const timer = setTimeout(
        () => {
          signal.removeEventListener("abort", cancel);
          resolve();
        },
        100 * 2 ** (index - 1),
      );
      function cancel() {
        clearTimeout(timer);
        reject(signal.reason);
      }
      signal.addEventListener("abort", cancel, { once: true });
    });
    return request(index + 1);
  }
}
