/**
 * ============================================================================
 * 2.8 Fetch API and Axios — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand HTTP clients in modern JavaScript by examining `fetch()`'s
 * low-level Web Platform design vs Axios's ergonomic application-layer features,
 * and building an Axios-like client over a local mock `fetch` transport.
 *
 * (All examples use a local `createMockFetch` transport — zero live network calls.)
 *
 * We will break this topic into 7 core concepts:
 *   1. `fetch()` vs Axios — Design Philosophy & Feature Comparison Matrix
 *   2. How `fetch()` Treats HTTP `4xx`/`5xx` (Why `!res.ok` Does NOT Reject!)
 *   3. Response Body `ReadableStream`, Single-Use Consumption & `res.clone()`
 *   4. Serialization, Headers, Timeouts (`AbortController` / `AbortSignal.timeout`)
 *   5. Building an Axios-Style Wrapper Over `fetch` (BaseURL & Error Normalization)
 *   6. Request & Response Interceptors (Middleware Chain & Error Recovery)
 *   7. Single-Flight 401 Token Refresh Pattern (Preventing Duplicate Refresh Calls)
 *
 * Followed by:
 *   8. Putting Everything Together
 *   9. Connected Concepts — What to Study Next
 *  10. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 2.08-fetch-api-and-axios.js
 */

async function runSections(sections) {
  for (const section of sections) {
    await section();
  }
}

// Local mock transport mimicking browser/Node `fetch(url, options)` without real network I/O
function createMockFetch(handler) {
  return async function mockFetch(url, options = {}) {
    await new Promise((r) => setTimeout(r, options.delayMs ?? 10));
    if (options.signal?.aborted) {
      throw options.signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
    }
    const { status = 200, body = {}, headers = {} } = await handler(url, options);

    const makeResponse = () => {
      let bodyConsumed = false;
      return {
        ok: status >= 200 && status < 300,
        status,
        statusText: status >= 200 && status < 300 ? "OK" : "Error",
        headers,
        async json() {
          if (bodyConsumed) throw new TypeError("Body already used");
          bodyConsumed = true;
          return structuredClone(body);
        },
        async text() {
          if (bodyConsumed) throw new TypeError("Body already used");
          bodyConsumed = true;
          return typeof body === "string" ? body : JSON.stringify(body);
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
// CONCEPT 1: `fetch()` vs Axios — Design Philosophy & Feature Matrix
// ============================================================================
// `fetch` is a low-level Web Standard primitive (built into browsers and Node 18+).
// Axios is a higher-level HTTP client library built for application ergonomics.
//
//   +------------------------+---------------------------+---------------------------+
//   | Feature                | Native Fetch API          | Axios                     |
//   +------------------------+---------------------------+---------------------------+
//   | Built-in / Bundle size | Native (0 KB)             | Third-party dependency    |
//   | HTTP 404 / 500         | RESOLVES (`res.ok=false`) | REJECTS automatically     |
//   | JSON request/response  | Manual stringify & .json()| Automatic                 |
//   | Interceptors           | DIY wrapper needed        | Built-in req/res hooks    |
//   | Timeout                | AbortController / signal  | `timeout: ms` option      |
//   | Upload progress        | Limited / stream-based    | `onUploadProgress` built-in|
//   | BaseURL / instances    | DIY wrapper needed        | `axios.create({ baseURL })`|
//   +------------------------+---------------------------+---------------------------+

async function section1() {
  console.log("=== CONCEPT 1: Native fetch() Availability Check ===");
  console.log("Global fetch available in this Node runtime?", typeof fetch === "function");
}

// ============================================================================
// CONCEPT 2: Why `fetch()` Does NOT Reject on HTTP 404 or 500
// ============================================================================
// Why does `await fetch("/missing")` resolve cleanly when the server returns 404?
//   Because the *network transport* SUCCEEDED — the server received your request
//   and sent back a valid HTTP response!
//   `fetch()` ONLY rejects on:
//     - Network failure (DNS error, offline, connection refused, CORS block)
//     - Request aborted via `AbortSignal`
//
// Rule: ALWAYS check `if (!res.ok)` (which checks `200 <= status < 300`)!
// Also guard empty responses (like `204 No Content`) before calling `res.json()`.

async function section2() {
  console.log("\n=== CONCEPT 2: Checking !res.ok on 404/500 Responses ===");

  const mockFetch = createMockFetch(async () => ({
    status: 404,
    body: { message: "User not found" },
  }));

  async function safeFetchJson(url) {
    const res = await mockFetch(url);
    if (!res.ok) {
      const errBody = await res.json();
      throw new Error(`HTTP ${res.status}: ${errBody.message}`);
    }
    return res.json();
  }

  try {
    await safeFetchJson("/api/users/999");
  } catch (err) {
    console.log("  Caught explicit !res.ok error:", err.message);
  }
}

// ============================================================================
// CONCEPT 3: Response Body Streams, Single-Use Consumption & `res.clone()`
// ============================================================================
// Why does calling `await res.json()` twice throw `TypeError: Body already used`?
//   Internally, `res.body` is a `ReadableStream`. Reading it via `.json()`,
//   `.text()`, or `.arrayBuffer()` consumes and locks that stream so large
//   responses don't have to stay buffered in memory twice!
//
// How to inspect a response in a logger/cache AND still return it to callers:
//   Call `const copy = res.clone()` BEFORE reading the body!

async function section3() {
  console.log("\n=== CONCEPT 3: Single-Use Body Stream & res.clone() ===");

  const mockFetch = createMockFetch(async () => ({
    status: 200,
    body: { service: "orders", healthy: true },
  }));

  const res = await mockFetch("/health");
  const cloned = res.clone();

  console.log("  1st read (original):", await res.json());
  try {
    await res.json();
  } catch (err) {
    console.log("  2nd read on same Response threw:", err.message);
  }
  console.log("  Read from res.clone():", await cloned.json());
}

// ============================================================================
// CONCEPT 4: Request Serialization, Headers & Timeouts
// ============================================================================
// Common `fetch` mistakes:
//   1. Passing a JS object directly as `body: { a: 1 }` -> turns into `"[object Object]"`!
//      You MUST pass `body: JSON.stringify(data)` + `"Content-Type": "application/json"`.
//   2. Forgetting a timeout -> `fetch` can hang indefinitely if a server stalls.
//      Pair `AbortController` + `setTimeout(() => controller.abort(), ms)` (or
//      `AbortSignal.timeout(ms)`), and ALWAYS `clearTimeout` in `finally`!

async function section4() {
  console.log("\n=== CONCEPT 4: Manual JSON Serialization & Abort Timeout ===");

  const mockFetch = createMockFetch(async (url, opts) => ({
    status: 200,
    body: { url, parsedBody: JSON.parse(opts.body), ct: opts.headers["Content-Type"] },
  }));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Request timeout")), 100);
  try {
    const res = await mockFetch("/api/echo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hello: "world" }),
      signal: controller.signal,
    });
    console.log("  Echoed:", await res.json());
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// CONCEPT 5 & 6: Building an Axios-Style Wrapper + Interceptors Over `fetch`
// ============================================================================
// Let's combine Concept 5 (Axios-like wrapper: `baseURL`, auto-JSON, `!res.ok`
// throw, timeout) and Concept 6 (Request & Response Interceptors pipeline):
//
//   Request Flow:
//     config -> [reqInterceptor1] -> [reqInterceptor2] -> fetchImpl(...)
//   Response Flow:
//     res -> [resFulfilled1] -> [resFulfilled2] -> caller
//     err -> [resRejected1 (can recover OR rethrow)] -> caller

function createHttpClient(fetchImpl, { baseURL = "", timeout = 2000 } = {}) {
  const requestInterceptors = [];
  const responseInterceptors = [];

  async function request(config) {
    let reqConfig = { method: "GET", headers: {}, ...config };
    for (const fn of requestInterceptors) {
      reqConfig = await fn(reqConfig);
    }

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new DOMException("Timeout exceeded", "AbortError")),
      reqConfig.timeout ?? timeout
    );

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
      const data = res.status === 204 ? null : await res.json();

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
      response: {
        use: (onFulfilled, onRejected) =>
          responseInterceptors.push({ onFulfilled, onRejected }),
      },
    },
  };
}

async function section5And6() {
  console.log("\n=== CONCEPT 5 & 6: Axios-Style Wrapper & Interceptors ===");

  const mockFetch = createMockFetch(async (url, opts) => {
    if (url.endsWith("/slow")) return { status: 200, body: { slow: true } };
    return {
      status: 201,
      body: { created: JSON.parse(opts.body), authHeader: opts.headers.Authorization },
    };
  });

  const api = createHttpClient(mockFetch, { baseURL: "https://api.local", timeout: 40 });
  api.interceptors.request.use((cfg) => {
    cfg.headers.Authorization = "Bearer token-123";
    return cfg;
  });
  api.interceptors.response.use((res) => {
    res.data.interceptedAt = "response-middleware";
    return res;
  });

  const res = await api.post("/items", { name: "Mechanical Keyboard" });
  console.log("  POST status:", res.status, "| data:", res.data);

  try {
    await api.get("/slow", { delayMs: 80, timeout: 15 });
  } catch (err) {
    console.log("  Timeout aborted cleanly:", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 7: Single-Flight 401 Token Refresh Pattern
// ============================================================================
// Classic Frontend/BFF Interview Question:
//   "When a dashboard fires 3 parallel requests (`/me`, `/orders`, `/settings`)
//    and the access token just expired, all 3 fail with HTTP 401 simultaneously!
//    If each interceptor calls `/auth/refresh`, you fire 3 refresh calls (and
//    often invalidate your own refresh token rotation!). How do you fix this?"
//
// Solution (Single-Flight Lock via Shared Promise):
//   Store the in-flight `refreshPromise` in a shared closure variable:
//     - Request 1 sees `refreshPromise === null` -> starts `/auth/refresh` and stores it.
//     - Requests 2 & 3 see `refreshPromise !== null` -> `await refreshPromise`!
//     - All 3 retry their original request ONCE using `_retried = true` guard!
//     - `.finally(() => { refreshPromise = null; })` clears it after completion.

async function section7() {
  console.log("\n=== CONCEPT 7: Single-Flight 401 Token Refresh ===");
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

  console.log("  All 3 retried:", responses.map((r) => r.data.resource));
  console.log("  Total /auth/refresh calls made (must be 1):", refreshCalls);
}

// ============================================================================
// SECTION 8: Putting Everything Together
// ============================================================================
// End-to-end client pipeline:
//   - Auth header injection via request interceptor
//   - Response normalization (`!res.ok` throws structured error)
//   - Automatic single-flight 401 refresh + retry
//   - Hard timeout guard so stuck endpoints fail predictably

async function section8() {
  console.log("\n=== SECTION 8: Putting Everything Together ===");
  const mockFetch = createMockFetch(async (url) => {
    if (url.endsWith("/404")) return { status: 404, body: { error: "Missing" } };
    return { status: 200, body: { ok: true, url } };
  });

  const client = createHttpClient(mockFetch, { baseURL: "https://svc.local", timeout: 50 });
  const ok = await client.get("/status");
  console.log("  GET /status:", ok.status, ok.data);

  try {
    await client.get("/404");
  } catch (err) {
    console.log("  Normalized HTTP error:", err.status, err.data);
  }
}

// ============================================================================
// SECTION 9: Connected Concepts — What to Study Next
// ============================================================================
//   1. Sequential vs Parallel API Calls       (See 2.07)
//   2. AbortController & Race Conditions      (See 2.09)
//   3. Async/Await & Retry Backoff            (See 2.06)
//   4. Async Streams & Generators             (See 2.10)

// ============================================================================
// SECTION 10: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: When does `fetch()` actually reject?
//     -> Only on network/transport errors or aborts — NOT on HTTP 404 or 500!
//
// Q2: Why does calling `await res.json()` twice throw `Body already used`?
//     -> Response body is a one-time ReadableStream; use `res.clone()` beforehand.
//
// Q3: In Axios/our wrapper, why put `err.config._retried = true` in a 401 handler?
//     -> Prevents infinite retry loops if the refreshed token STILL gets 401.
//
// Q4: What happens if you forget `JSON.stringify(obj)` in `fetch`'s `body`?
//     -> JS coerces `obj` via `.toString()` into `"[object Object]"`.
//
// Q5: Why store `refreshPromise` outside the interceptor callback and clear it
//     in `.finally()`?
//     -> So concurrent 401s share ONE in-flight refresh request, and future
//        expirations after it settles can trigger a fresh refresh.
//
// Q6 (Coding): Verify our `createHttpClient` supports `204 No Content` without
//     failing on `res.json()`.

async function section10() {
  console.log("\n=== SECTION 10: Quiz Verification ===");
  const mockFetch = createMockFetch(async () => ({ status: 204, body: null }));
  const client = createHttpClient(mockFetch);
  const res = await client.request({ method: "DELETE", url: "/items/1" });
  console.log("Q6 Verified 204 No Content handling:", res.status, res.data);
}

runSections([
  section1,
  section2,
  section3,
  section4,
  section5And6,
  section7,
  section8,
  section10,
]);
