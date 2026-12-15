/**
 * @Topic 2.7 Sequential vs Parallel API Calls
 * @Summary Compares sequential vs parallel async execution timing, highlights
 * accidental serialization bugs, implements a concurrency-limited worker pool,
 * and demonstrates staged fan-out and partial-failure handling.
 */

async function runDemos(demos) {
  for (const demo of demos) {
    await demo();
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
// Q1 (Conceptual): When should API calls be sequential vs parallel?
// ============================================================================
/*
 * Answer:
 * - Sequential: When Request B depends on data returned by Request A (e.g.,
 *   login -> token -> fetch profile), or when strict ordering/rate limits apply.
 *   Total latency ≈ sum(T1 + T2 + ... + Tn).
 * - Parallel: When requests are independent (e.g., dashboard widgets: user info
 *   + notifications + analytics).
 *   Total latency ≈ max(T1, T2, ..., Tn).
 */

async function demoQ1() {
  console.log("--- Q1: Sequential (dependent) vs Parallel (independent) ---");
  const auth = await mockApi("/auth", 15);
  const profile = await mockApi(`/users/${auth.endpoint}`, 15);
  console.log("Sequential dependent result:", profile.endpoint);
}

// ============================================================================
// Q2 (Timing Comparison): Measure sequential `for...of` vs parallel `Promise.all`
// ============================================================================
/*
 * Question: Given 3 independent 40ms API calls, compare total wall-clock time
 * between `for...of` with `await` and `Promise.all`.
 */

async function demoQ2() {
  console.log("\n--- Q2: Wall-clock timing comparison ---");
  const endpoints = ["/a", "/b", "/c"];

  const seqStart = performance.now();
  const seqResults = [];
  for (const ep of endpoints) {
    seqResults.push(await mockApi(ep, 35));
  }
  const seqMs = Math.round(performance.now() - seqStart);

  const parStart = performance.now();
  const parResults = await Promise.all(endpoints.map((ep) => mockApi(ep, 35)));
  const parMs = Math.round(performance.now() - parStart);

  console.log(`Sequential (${seqResults.length} calls): ~${seqMs}ms`);
  console.log(`Parallel (${parResults.length} calls):   ~${parMs}ms`);
}

// ============================================================================
// Q3 (Tricky Bug): Accidental serialization in `async` functions
// ============================================================================
/*
 * Question: Spot the performance bug in:
 *   const user = await mockApi("/user", 30);
 *   const posts = await mockApi("/posts", 30);
 *
 * Answer:
 * - Even though `/posts` does NOT depend on `user`, awaiting `/user` on line 1
 *   pauses the function for 30ms before `/posts` even starts (60ms total).
 * - Fix: Kick off both promises first (or use `Promise.all`) so both run in
 *   parallel (~30ms total).
 */

async function demoQ3() {
  console.log("\n--- Q3: Fixing accidental serialization ---");
  const t0 = performance.now();

  // Eager start: both requests are initiated immediately before any `await`
  const userPromise = mockApi("/user", 30);
  const postsPromise = mockApi("/posts", 30);

  const user = await userPromise;
  const posts = await postsPromise;
  console.log(`Eager parallel took ~${Math.round(performance.now() - t0)}ms:`, user.endpoint, posts.endpoint);
}

// ============================================================================
// Q4 (Coding): Implement a concurrency-limited pool (`runWithConcurrencyLimit`)
// ============================================================================
/*
 * Question: Firing 1,000 `Promise.all` requests at once can overwhelm a backend
 * or hit rate limits. Implement `runWithConcurrencyLimit(tasks, limit)` so at
 * most `limit` tasks run simultaneously, preserving result order.
 */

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

async function demoQ4() {
  console.log("\n--- Q4: Concurrency-limited batch execution (max 2 in-flight) ---");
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
  console.log("Results:", out);
  console.log(`Max concurrent: ${maxObserved} (limit 2), elapsed ~${Math.round(performance.now() - t0)}ms`);
}

// ============================================================================
// Q5 (Coding): Partial failures in parallel calls (`Promise.allSettled`)
// ============================================================================
/*
 * Question: How do you prevent one failing widget API call from crashing all
 * other parallel widget calls?
 *
 * Answer: Use `Promise.allSettled` (or attach individual `.catch()` fallbacks)
 * and separate fulfilled values from failed ones.
 */

async function demoQ5() {
  console.log("\n--- Q5: Handling partial failures gracefully ---");
  const calls = [
    mockApi("/stats", 15),
    mockApi("/broken-feed", 10, true),
    mockApi("/notifications", 20),
  ];

  const settled = await Promise.allSettled(calls);
  const successes = settled
    .filter((r) => r.status === "fulfilled")
    .map((r) => r.value.endpoint);
  const failures = settled
    .filter((r) => r.status === "rejected")
    .map((r) => r.reason.message);

  console.log("Succeeded:", successes, "| Failed:", failures);
}

// ============================================================================
// Q6 (Coding): Hybrid DAG pattern (Sequential stage -> Parallel fan-out)
// ============================================================================
/*
 * Question: Fetch an organization first, then fetch its members, billing, and
 * settings in parallel using `org.id`.
 */

async function demoQ6() {
  console.log("\n--- Q6: Staged sequential + parallel fan-out ---");
  const t0 = performance.now();
  const org = await mockApi("/org/acme", 20);
  const [members, billing, settings] = await Promise.all([
    mockApi(`${org.endpoint}/members`, 25),
    mockApi(`${org.endpoint}/billing`, 25),
    mockApi(`${org.endpoint}/settings`, 25),
  ]);

  console.log(
    "Loaded:",
    [members.endpoint, billing.endpoint, settings.endpoint],
    `in ~${Math.round(performance.now() - t0)}ms (20 + 25 = ~45ms, not 95ms)`
  );
}

runDemos([demoQ1, demoQ2, demoQ3, demoQ4, demoQ5, demoQ6]);
