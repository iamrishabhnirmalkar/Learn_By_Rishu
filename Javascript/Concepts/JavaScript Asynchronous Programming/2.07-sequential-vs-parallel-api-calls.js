/**
 * ============================================================================
 * 2.7 Sequential vs Parallel API Calls — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand async orchestration patterns from the perspective of a
 * backend/frontend systems engineer — balancing latency, data dependencies,
 * partial failures, and downstream rate limits.
 *
 * We will break this topic into 6 core concepts:
 *   1. Dependent vs Independent Requests (Latency Math & Decision Criteria)
 *   2. Sequential Execution (`for...of` + `await`) — Order & Dependency Chains
 *   3. Parallel Execution (`Promise.all`) & The Accidental Serialization Bug
 *   4. Handling Partial Failures Gracefully (`Promise.allSettled` + Fallbacks)
 *   5. Concurrency Limiting (Worker Pool Pattern — Avoiding Thundering Herd)
 *   6. Hybrid DAG Orchestration (Sequential Stages + Parallel Fan-Out)
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 2.07-sequential-vs-parallel-api-calls.js
 */

async function runSections(sections) {
  for (const section of sections) {
    await section();
  }
}

function mockApi(endpoint, latencyMs, shouldFail = false) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (shouldFail) return reject(new Error(`500 from ${endpoint}`));
      resolve({ endpoint, latencyMs, data: `payload(${endpoint})` });
    }, latencyMs);
  });
}

// ============================================================================
// CONCEPT 1: Dependent vs Independent Requests (Latency Math)
// ============================================================================
// Before writing `await`, ask ONE architectural question:
//   "Does Request B actually NEED data returned by Request A?"
//
//   +-------------------+-------------------------------+---------------------+
//   | Pattern           | Timeline                      | Total Latency       |
//   +-------------------+-------------------------------+---------------------+
//   | Sequential        | [--A--] -> [--B--] -> [--C--] | T_A + T_B + T_C     |
//   | Parallel          | [--A--]                       | max(T_A, T_B, T_C)  |
//   |                   | [--B--]                       |                     |
//   |                   | [--C--]                       |                     |
//   +-------------------+-------------------------------+---------------------+
//
// When Sequential IS Required:
//   1. Data dependency: `/auth` returns a token needed by `/profile`.
//   2. Strict ordering: bank ledger debits or ordered mutations.
//   3. Strict rate limit of 1 request at a time.

async function section1() {
  console.log("=== CONCEPT 1: Dependent Sequential Chain ===");
  const auth = await mockApi("/auth", 15);
  const profile = await mockApi(`/profile?token=${auth.endpoint}`, 15);
  console.log("  Dependent chain completed:", profile.endpoint);
}

// ============================================================================
// CONCEPT 2: Sequential vs Parallel Wall-Clock Measurement
// ============================================================================
// Three independent 30ms API calls:
//   - Sequential (`for...of` with `await`): 30 + 30 + 30 ≈ 90ms
//   - Parallel (`Promise.all(endpoints.map(...))`): max(30, 30, 30) ≈ 30ms!
//
// Notice that `endpoints.map(ep => mockApi(ep, 30))` starts ALL 3 requests
// immediately in the synchronous `.map()` pass before `Promise.all` awaits them!

async function section2() {
  console.log("\n=== CONCEPT 2: Sequential vs Parallel Timing ===");
  const endpoints = ["/users", "/orders", "/alerts"];

  const seqStart = performance.now();
  const seqResults = [];
  for (const ep of endpoints) {
    seqResults.push(await mockApi(ep, 30));
  }
  const seqMs = Math.round(performance.now() - seqStart);

  const parStart = performance.now();
  const parResults = await Promise.all(endpoints.map((ep) => mockApi(ep, 30)));
  const parMs = Math.round(performance.now() - parStart);

  console.log(`  Sequential (${seqResults.length} calls): ~${seqMs}ms`);
  console.log(`  Parallel   (${parResults.length} calls): ~${parMs}ms`);
}

// ============================================================================
// CONCEPT 3: The Accidental Serialization Bug (Eager Start vs Inline Await)
// ============================================================================
// One of the most common real-world performance bugs in `async/await` code:
//
//   // BUG: Accidental Serialization (~60ms!)
//   const user  = await mockApi("/user", 30);
//   const posts = await mockApi("/posts", 30); // waits unnecessarily!
//
// Fix Option A (Best): `const [user, posts] = await Promise.all([...])`
// Fix Option B (Eager Start): Kick off both promises BEFORE awaiting either:
//   const userPromise  = mockApi("/user", 30);
//   const postsPromise = mockApi("/posts", 30);
//   const user  = await userPromise;
//   const posts = await postsPromise;
//
// Watch out! If `userPromise` can reject while you're awaiting `postsPromise`
// first, prefer `Promise.all` so both rejections are attached immediately.

async function section3() {
  console.log("\n=== CONCEPT 3: Fixing Accidental Serialization ===");
  const t0 = performance.now();

  const userPromise = mockApi("/user", 30);
  const postsPromise = mockApi("/posts", 30);

  const user = await userPromise;
  const posts = await postsPromise;
  console.log(
    `  Eager parallel took ~${Math.round(performance.now() - t0)}ms:`,
    user.endpoint,
    posts.endpoint
  );
}

// ============================================================================
// CONCEPT 4: Handling Partial Failures (`Promise.allSettled` & Fallbacks)
// ============================================================================
// Problem with `Promise.all`:
//   If 1 out of 5 dashboard widgets fails (e.g., `/recommendations` returns 500),
//   `Promise.all` rejects the ENTIRE dashboard load!
//
// Two clean fixes:
//   1. `Promise.allSettled(...)` -> inspect `status === "fulfilled"` vs `"rejected"`.
//   2. Per-call `.catch(fallback)` -> `Promise.all([a, b.catch(() => [])])`
//      when each widget has a known default fallback value.

async function section4() {
  console.log("\n=== CONCEPT 4: Partial Failures with Promise.allSettled ===");

  const settled = await Promise.allSettled([
    mockApi("/stats", 15),
    mockApi("/broken-feed", 10, true),
    mockApi("/notifications", 20),
  ]);

  const successes = settled
    .filter((r) => r.status === "fulfilled")
    .map((r) => r.value.endpoint);
  const failures = settled
    .filter((r) => r.status === "rejected")
    .map((r) => r.reason.message);

  console.log("  Succeeded:", successes);
  console.log("  Failed   :", failures);
}

// ============================================================================
// CONCEPT 5: Concurrency Limiting (Worker Pool Pattern)
// ============================================================================
// Why NOT always fire `Promise.all(1000Tasks)`?
//   - Browsers limit concurrent connections per origin; Node/databases have
//     connection pool caps; third-party APIs enforce rate limits (429)!
//   - Firing 1,000 requests at once causes timeouts, memory spikes, and bans.
//
// Solution: A fixed pool of `N` concurrent workers pulling from a shared index!
//
//   Pool (limit = 2):
//     Worker 1: [Task 0] -> [Task 2] -> [Task 4]
//     Worker 2: [Task 1] -> [Task 3]
//   Note: Because JS is single-threaded between `await` points, reading and
//   incrementing `nextIndex` before `await` has ZERO data-race bugs!

async function runWithConcurrencyLimit(taskFns, limit = 2) {
  const results = new Array(taskFns.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < taskFns.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await taskFns[current]();
    }
  }

  const workerCount = Math.min(limit, taskFns.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

async function section5() {
  console.log("\n=== CONCEPT 5: Concurrency-Limited Worker Pool (max 2) ===");
  let inFlight = 0;
  let maxObserved = 0;

  const tasks = [1, 2, 3, 4, 5].map((id) => async () => {
    inFlight += 1;
    maxObserved = Math.max(maxObserved, inFlight);
    const res = await mockApi(`/item/${id}`, 15);
    inFlight -= 1;
    return res.endpoint;
  });

  const t0 = performance.now();
  const out = await runWithConcurrencyLimit(tasks, 2);
  console.log("  Ordered results:", out);
  console.log(
    `  Max concurrent observed: ${maxObserved} (limit 2) | elapsed ~${Math.round(
      performance.now() - t0
    )}ms`
  );
}

// ============================================================================
// CONCEPT 6: Hybrid DAG Orchestration (Sequential Stages + Parallel Fan-Out)
// ============================================================================
// Real APIs often form a Directed Acyclic Graph (DAG):
//
//                [/auth] (15ms)
//                    |
//              [/org/acme] (20ms)
//             /      |       \
//     [/members] [/billing] [/settings]  (25ms in parallel!)
//
// Total time = 15 + 20 + 25 = ~60ms instead of 15 + 20 + 25 + 25 + 25 = 110ms!

async function section6() {
  console.log("\n=== CONCEPT 6: Hybrid Sequential + Parallel DAG ===");
  const t0 = performance.now();

  const auth = await mockApi("/auth", 15);
  const org = await mockApi(`/org/acme?auth=${auth.endpoint}`, 20);
  const [members, billing, settings] = await Promise.all([
    mockApi(`${org.endpoint}/members`, 25),
    mockApi(`${org.endpoint}/billing`, 25),
    mockApi(`${org.endpoint}/settings`, 25),
  ]);

  console.log(
    "  Loaded:",
    [members.endpoint, billing.endpoint, settings.endpoint],
    `in ~${Math.round(performance.now() - t0)}ms`
  );
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Dashboard Loader combining:
//   1. Sequential auth -> org lookup
//   2. Parallel widgets via `Promise.allSettled`
//   3. Concurrency-limited batch enrichment of item IDs
//
// Decision Table:
//   +------------------------------+----------------------------------------+
//   | Requirement                  | Pattern                                |
//   +------------------------------+----------------------------------------+
//   | Step B needs Step A's output | `await stepA(); await stepB();`        |
//   | Independent, must all pass   | `await Promise.all([...])`             |
//   | Independent, partial ok      | `await Promise.allSettled([...])`      |
//   | Large batch / rate-limited   | `runWithConcurrencyLimit(tasks, N)`    |
//   +------------------------------+----------------------------------------+

async function section7() {
  console.log("\n=== SECTION 7: Putting Everything Together ===");
  const t0 = performance.now();

  const org = await mockApi("/org/cyfuture", 15);
  const widgets = await Promise.allSettled([
    mockApi(`${org.endpoint}/summary`, 15),
    mockApi(`${org.endpoint}/ads`, 10, true),
  ]);
  const enriched = await runWithConcurrencyLimit(
    [101, 102, 103, 104].map((id) => () => mockApi(`/enrich/${id}`, 10)),
    2
  );

  console.log(
    "  Widgets ok:",
    widgets.filter((w) => w.status === "fulfilled").length,
    "| Enriched:",
    enriched.map((e) => e.endpoint),
    `| Total ~${Math.round(performance.now() - t0)}ms`
  );
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Promise Combinators             (See 2.05)
//   2. Async/Await & Error Handling    (See 2.06)
//   3. Fetch API & Axios Client Design (See 2.08)
//   4. AbortController & Cancellation  (See 2.09)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Two independent API calls take 40ms and 60ms. What is total latency
//     sequentially vs with `Promise.all`?
//     -> ~100ms sequentially vs ~60ms in parallel.
//
// Q2: Spot the bug:
//       const a = await fetchA();
//       const b = await fetchB(); // doesn't depend on `a`!
//     -> Accidental serialization; `fetchB` doesn't even start until `fetchA` finishes.
//
// Q3: In `runWithConcurrencyLimit`, why doesn't `let current = nextIndex; nextIndex += 1;`
//     cause a race condition between workers?
//     -> JS is single-threaded and run-to-completion between `await` points; no
//        worker can interrupt another between those two synchronous lines.
//
// Q4: How do you prevent one failing widget from failing `Promise.all`?
//     -> Use `Promise.allSettled` or attach `.catch(fallback)` per promise.
//
// Q5: Does `Promise.all` cancel remaining in-flight promises when one rejects?
//     -> No! It rejects immediately, but other promises keep running unless aborted.
//
// Q6 (Coding): Verify `runWithConcurrencyLimit([])` handles empty task arrays cleanly.

async function section9() {
  console.log("\n=== SECTION 9: Quiz Verification ===");
  const emptyOut = await runWithConcurrencyLimit([], 3);
  console.log("Q6 Empty task list result:", emptyOut);
}

runSections([
  section1,
  section2,
  section3,
  section4,
  section5,
  section6,
  section7,
  section9,
]);
