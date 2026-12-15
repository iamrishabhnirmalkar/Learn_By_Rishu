/**
 * @Topic 2.8 Fetch API and Axios
 * @Summary Compares Fetch API vs Axios, highlights Fetch gotchas (4xx/5xx not
 * rejecting, single-use body stream), and implements an Axios-style HTTP client
 * with interceptors, timeouts, and single-flight 401 token refresh using mocks.
 */

async function runDemos(demos) {
  for (const demo of demos) {
    await demo();
  }
}

// Local mock transport mimicking browser `fetch(url, options)` without real network I/O
function createMockFetch(handler) {
  return async function mockFetch(url, options = {}) {
    await new Promise((r) => setTimeout(r, options.delayMs ?? 10));
    if (options.signal?.aborted) {
      throw new DOMException("The operation was aborted.", "AbortError");
    }
    const { status = 200, body = {} } = await handler(url, options);

    const makeResponse = () => {
      let bodyConsumed = false;
      return {
        ok: status >= 200 && status < 300,
        status,
        statusText: status >= 200 && status < 300 ? "OK" : "Error",
        async json() {
          if (bodyConsumed) throw new TypeError("Body already used");
          bodyConsumed = true;
          return structuredClone(body);
        },
        clone() {
          if (bodyConsumed) throw new TypeError("Response body is already used");
          return makeResponse();
        },
      };
    };

    return makeResponse();
  };
}

// ============================================================================
// Q1 (Conceptual): Key differences between Fetch API and Axios
// ============================================================================
/*
 * Answer:
 * 1. Error handling: `fetch()` only rejects on network failure or abort; HTTP
 *    404/500 still RESOLVE with `res.ok === false`. Axios rejects on non-2xx.
 * 2. JSON handling: `fetch()` requires manual `JSON.stringify(body)` + `await res.json()`.
 *    Axios auto-serializes request data and auto-parses JSON responses.
 * 3. Interceptors: Axios has built-in request/response interceptors; `fetch` needs
 *    a wrapper function.
 * 4. Timeouts & Cancellation: `fetch` uses `AbortController` / `AbortSignal.timeout()`;
 *    Axios supports both `timeout: ms` and `signal`.
 * 5. Upload/Download progress & XSRF defaults: Axios provides `onUploadProgress`
 *    and XSRF cookie header helpers out of the box.
 */

function demoQ1() {
  console.log("--- Q1: Fetch vs Axios conceptual differences summarized in comments ---");
}

// ============================================================================
// Q2 (Tricky Gotcha): Why does `fetch()` NOT throw on HTTP 404 or 500?
// ============================================================================
/*
 * Answer:
 * - Receiving a 404/500 means the HTTP transaction succeeded (server replied).
 * - Always check `if (!response.ok) throw new Error(...)` before parsing JSON!
 */

async function demoQ2() {
  console.log("\n--- Q2: Fetch 404/500 does not reject automatically ---");
  const mockFetch = createMockFetch(async () => ({
    status: 404,
    body: { message: "User not found" },
  }));

  async function safeFetchJson(url) {
    const res = await mockFetch(url);
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(`HTTP ${res.status}: ${errData.message}`);
    }
    return res.json();
  }

  try {
    await safeFetchJson("/api/users/999");
  } catch (err) {
    console.log("Caught explicit !res.ok error:", err.message);
  }
}

// ============================================================================
// Q3 (Tricky Gotcha): "Body already used" when reading `res.json()` twice
// ============================================================================
/*
 * Question: Why does calling `await res.json()` twice fail, and how do you read
 * a response in both a logger/cache and your caller?
 *
 * Answer:
 * - A `Response` body is a one-time ReadableStream. Once consumed, reading it
 *   again throws `TypeError: Body already used`.
 * - Fix: Call `res.clone()` BEFORE reading the body!
 */

async function demoQ3() {
  console.log("\n--- Q3: Response stream single-use & res.clone() ---");
  const mockFetch = createMockFetch(async () => ({
    status: 200,
    body: { ok: true },
  }));

  const res = await mockFetch("/api/ping");
  const cloned = res.clone();

  console.log("Original read:", await res.json());
  try {
    await res.json();
  } catch (err) {
    console.log("2nd read on same Response throws:", err.message);
  }
  console.log("Cloned read succeeds:", await cloned.json());
}

// ============================================================================
// Q4 & Q5 (Coding): Build an Axios-like client over `fetch` with interceptors & timeout
// ============================================================================
/*
 * Question: Wrap `fetch` to provide:
 * - `baseURL` & automatic JSON serialization/parsing
 * - Reject on `!res.ok`
 * - Timeout via `AbortController`
 * - `interceptors.request` and `interceptors.response`
 */

function createHttpClient(fetchImpl, { baseURL = "", timeout = 2000 } = {}) {
  const requestInterceptors = [];
  const responseInterceptors = [];

  async function request(config) {
    let reqConfig = { method: "GET", headers: {}, ...config };
    for (const fn of requestInterceptors) {
      reqConfig = await fn(reqConfig);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), reqConfig.timeout ?? timeout);

    try {
      const fetchOpts = {
        method: reqConfig.method,
        headers: { "Content-Type": "application/json", ...reqConfig.headers },
        signal: controller.signal,
        delayMs: reqConfig.delayMs,
      };
      if (reqConfig.data !== undefined) {
        fetchOpts.body = JSON.stringify(reqConfig.data);
      }

      const res = await fetchImpl(`${baseURL}${reqConfig.url}`, fetchOpts);
      const data = await res.json();

      if (!res.ok) {
        const err = new Error(`Request failed with status ${res.status}`);
        err.status = res.status;
        err.data = data;
        err.config = reqConfig;
        throw err;
      }

      let response = { status: res.status, data, config: reqConfig };
      for (const { onFulfilled } of responseInterceptors) {
        if (onFulfilled) response = await onFulfilled(response);
      }
      return response;
    } catch (err) {
      let currentErr = err;
      for (const { onRejected } of responseInterceptors) {
        if (onRejected) {
          try {
            return await onRejected(currentErr);
          } catch (nextErr) {
            currentErr = nextErr;
          }
        }
      }
      throw currentErr;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    request,
    get: (url, opts) => request({ ...opts, method: "GET", url }),
    post: (url, data, opts) => request({ ...opts, method: "POST", url, data }),
    interceptors: {
      request: { use: (fn) => requestInterceptors.push(fn) },
      response: { use: (onFulfilled, onRejected) => responseInterceptors.push({ onFulfilled, onRejected }) },
    },
  };
}

async function demoQ4AndQ5() {
  console.log("\n--- Q4 & Q5: Axios-like wrapper with interceptors & timeout ---");
  const mockFetch = createMockFetch(async (url, opts) => {
    if (url.endsWith("/slow")) return { status: 200, body: { slow: true } };
    return { status: 201, body: { created: JSON.parse(opts.body), authHeader: opts.headers.Authorization } };
  });

  const api = createHttpClient(mockFetch, { baseURL: "https://api.local", timeout: 40 });
  api.interceptors.request.use((cfg) => {
    cfg.headers.Authorization = "Bearer token-123";
    return cfg;
  });

  const res = await api.post("/items", { name: "Book" });
  console.log("POST response:", res.status, res.data);

  try {
    await api.get("/slow", { delayMs: 80, timeout: 15 });
  } catch (err) {
    console.log("Timeout aborted:", err.name);
  }
}

// ============================================================================
// Q6 (Coding): Single-flight 401 Token Refresh Interceptor
// ============================================================================
/*
 * Question: When 3 parallel API calls fail with 401 simultaneously, how do you
 * ensure `/refresh-token` is called ONLY ONCE and all 3 requests retry cleanly?
 *
 * Answer: Store the in-flight `refreshPromise` in a shared variable so concurrent
 * 401s await the SAME promise, then clear it when settled.
 */

async function demoQ6() {
  console.log("\n--- Q6: Single-flight 401 token refresh ---");
  let accessToken = "expired";
  let refreshCalls = 0;

  const mockFetch = createMockFetch(async (url, opts) => {
    if (url === "/auth/refresh") {
      refreshCalls += 1;
      accessToken = "fresh-token";
      return { status: 200, body: { token: accessToken } };
    }
    if (opts.headers.Authorization !== "Bearer fresh-token") {
      return { status: 401, body: { error: "Token expired" } };
    }
    return { status: 200, body: { ok: true, resource: url } };
  });

  const api = createHttpClient(mockFetch);
  let refreshPromise = null;

  api.interceptors.request.use((cfg) => {
    cfg.headers.Authorization = `Bearer ${accessToken}`;
    return cfg;
  });

  api.interceptors.response.use(null, async (err) => {
    if (err.status !== 401 || err.config._retried) throw err;
    err.config._retried = true;

    if (!refreshPromise) {
      refreshPromise = api.post("/auth/refresh").finally(() => {
        refreshPromise = null;
      });
    }
    await refreshPromise;
    return api.request(err.config);
  });

  const responses = await Promise.all([
    api.get("/me"),
    api.get("/orders"),
    api.get("/settings"),
  ]);
  console.log("All 3 retried:", responses.map((r) => r.data.resource));
  console.log("Total /auth/refresh calls made:", refreshCalls);
}

runDemos([demoQ1, demoQ2, demoQ3, demoQ4AndQ5, demoQ6]);
