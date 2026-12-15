/**
 * ============================================================================
 * 2.1 Synchronous vs Asynchronous JavaScript — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand synchronous and asynchronous execution from the perspective
 * of a professional software engineer, not just memorized interview definitions.
 *
 * We will break this topic into 6 core concepts:
 *   1. Synchronous Execution & Blocking the Call Stack
 *   2. Asynchronous Execution & Non-Blocking Runtime Delegation
 *   3. Single-Threaded JS Engine vs Multi-Threaded Host Environment
 *   4. Concurrency vs Parallelism (Interleaving vs True Multi-Core)
 *   5. Cooperative Multitasking & Starvation (Why CPU Loops Delay Timers)
 *   6. Chunking Heavy Synchronous Work to Keep the Event Loop Responsive
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 2.01-synchronous-vs-asynchronous.js
 */

// Shared runner so async sections execute sequentially and console output
// stays cleanly grouped in reading order.
async function runSections(sections) {
  for (const section of sections) {
    await section();
  }
}

// ============================================================================
// CONCEPT 1: Synchronous Execution & Blocking the Call Stack
// ============================================================================
// What does "synchronous" mean?
//   Synchronous execution means statements run strictly one after another, in
//   the exact order they appear. Operation B cannot start until Operation A
//   finishes and returns from the Call Stack.
//
// Why does synchronous code "block"?
//   JavaScript has ONE main Call Stack per thread/realm. While a function is
//   on the Call Stack, the JS engine is actively executing its instructions:
//     - No other JS callback can run.
//     - In a browser, the main thread also shares layout/paint/input events,
//       so a slow synchronous loop freezes clicks, scrolling, and animations!
//     - In Node.js, a slow synchronous loop blocks the entire server from
//       accepting or responding to other incoming HTTP requests!
//
// Timeline (Synchronous):
//   [ Step 1: 5ms ] -> [ Step 2: 40ms (BLOCKING) ] -> [ Step 3: 5ms ]
//   Total elapsed = 5 + 40 + 5 = 50ms (thread is trapped during Step 2)
//
// Key Interview Nuance:
//   Synchronous is NOT bad! Simple calculations, array transforms, validation,
//   and state reads SHOULD be synchronous — async adds scheduling overhead.
//   Synchronous is only a problem when an operation is slow (I/O or heavy CPU).

async function section1() {
  console.log("=== CONCEPT 1: Synchronous Execution (Sequential & Blocking) ===");

  function validateOrder(order) {
    return order.items.length > 0 && order.total > 0;
  }

  function calculateTax(total) {
    return Number((total * 0.18).toFixed(2));
  }

  const order = { id: "ORD-101", items: ["Keyboard", "Mouse"], total: 2000 };
  console.log("1. Validating order...");
  const isValid = validateOrder(order);
  console.log("2. Is valid?", isValid);
  const tax = calculateTax(order.total);
  console.log("3. Calculated tax:", tax, "| Final total:", order.total + tax);
}

// ============================================================================
// CONCEPT 2: Asynchronous Execution & Non-Blocking Runtime Delegation
// ============================================================================
// What does "asynchronous" mean?
//   Asynchronous execution lets you *initiate* a slow operation now (like a
//   timer, network request, or disk read), hand off the waiting to the host
//   environment, and immediately continue executing the next synchronous lines.
//
// Step-by-step when `setTimeout(cb, 30)` runs:
//   1. `console.log("1. Sync start")` runs immediately on the Call Stack.
//   2. `setTimeout(cb, 30)` registers a 30ms timer in the Runtime (Web/Node API).
//      `setTimeout` itself returns a timer ID right away and pops off the stack!
//   3. `console.log("2. Sync end")` runs immediately — NO 30ms pause!
//   4. Call Stack becomes empty.
//   5. After ~30ms, the Runtime places `cb` into the Task Queue.
//   6. The Event Loop moves `cb` onto the empty Call Stack, and step 3 logs.
//
// Timeline (Non-blocking Async):
//   Main Thread: [1. Sync start] -> [register timer] -> [2. Sync end] -> (idle) -> [3. cb]
//   Host Timer :                     |--------- 30ms wait ---------|
//
// Common Misconception:
//   "Asynchronous code runs on a separate JavaScript thread."
//   FALSE! Your JavaScript callbacks STILL execute on the SAME single main JS
//   thread. Only the *waiting / I/O work* happens outside the JS Call Stack.

async function section2() {
  console.log("\n=== CONCEPT 2: Asynchronous Execution (Non-Blocking Delegation) ===");
  const trace = [];
  const t0 = performance.now();

  trace.push("1. Sync start");

  await new Promise((resolve) => {
    setTimeout(() => {
      trace.push(`3. Async timer callback (~${Math.round(performance.now() - t0)}ms)`);
      resolve();
    }, 30);

    trace.push("2. Sync end (ran immediately without waiting 30ms)");
  });

  console.log("Execution order:");
  for (const line of trace) console.log(" ", line);
}

// ============================================================================
// CONCEPT 3: Single-Threaded JS Engine vs Multi-Threaded Host Environment
// ============================================================================
// How can JavaScript be BOTH "single-threaded" and "non-blocking"?
//
//   +-----------------------------------------------------------------------+
//   |                 HOST RUNTIME (Browser or Node.js)                     |
//   |                                                                       |
//   |  +----------------------------------+   +--------------------------+  |
//   |  | JS Engine (e.g., V8)             |   | Runtime Background Layer |  |
//   |  | - Single Call Stack (1 thread)   |   | - OS epoll / kqueue /    |  |
//   |  | - Memory Heap                    |   |   IOCP for sockets       |  |
//   |  | - Runs JS 1 frame at a time      |   | - libuv threadpool (fs,  |  |
//   |  +----------------------------------+   |   dns, crypto) / Net I/O |  |
//   |                   ^                     +--------------------------+  |
//   |                   |                                  |                |
//   |                   +------- Queues + Event Loop <-----+                |
//   +-----------------------------------------------------------------------+
//
// Comparison: Sync Blocking I/O vs Async Non-Blocking I/O
//   +------------------------+------------------------+------------------------+
//   | Dimension              | Sync / Blocking I/O    | Async / Non-Blocking   |
//   +------------------------+------------------------+------------------------+
//   | Call Stack during wait | Frozen / stalled       | Free for other JS work |
//   | Latency for 2x 30ms    | ~60ms (always stacked) | ~30ms (overlapped)     |
//   | CPU utilization        | Wasted sitting idle    | Can compute while I/O  |
//   | Server scalability     | Poor (1 req/thread)    | High (many in-flight)  |
//   +------------------------+------------------------+------------------------+
//
// Note on Node.js `fs.readFileSync` vs `fs.promises.readFile`:
//   Node provides `*Sync` APIs strictly for CLI scripts or startup config.
//   Using `*Sync` inside an HTTP request handler blocks ALL concurrent users!

async function section3() {
  console.log("\n=== CONCEPT 3: Doing Useful CPU Work While Async I/O Waits ===");

  function mockAsyncDbRead(recordId, delayMs) {
    return new Promise((resolve) => {
      setTimeout(() => resolve({ recordId, status: "active" }), delayMs);
    });
  }

  const t0 = performance.now();
  const dbPromise = mockAsyncDbRead(42, 35);

  // Main thread is NOT idle or stalled while the 35ms I/O is in flight
  const computedSum = [10, 20, 30, 40].reduce((acc, n) => acc + n, 0);
  console.log("Computed local work while DB I/O was in flight -> sum =", computedSum);

  const record = await dbPromise;
  console.log("DB record arrived:", record, `in ~${Math.round(performance.now() - t0)}ms`);
}

// ============================================================================
// CONCEPT 4: Concurrency vs Parallelism
// ============================================================================
// These two words are frequently confused in interviews:
//
//   1. Concurrency (Structure / Interleaving):
//      Dealing with multiple tasks over overlapping time periods on ONE thread.
//      Example: Firing 3 API requests concurrently. While waiting for all 3
//      responses from the network, the single JS thread handles whichever
//      callback finishes first.
//
//      Thread 1: [Start A][Start B][Start C] ... [Handle B] ... [Handle A & C]
//
//   2. Parallelism (Execution / Hardware):
//      Physically executing multiple computations at the exact same instant
//      on multiple CPU cores.
//      Example: Web Workers (Browser) or `worker_threads` (Node.js) running
//      image compression or heavy math simultaneously on Core 1 and Core 2.
//
//      Core 1: [====== Task A ======]
//      Core 2: [====== Task B ======]
//
// Mental Model:
//   - Concurrency = 1 chef juggling 3 pots on a stove (start pasta, chop salad
//     while water boils, check sauce).
//   - Parallelism = 3 chefs each cooking a dish at the exact same second.
//
// Standard JS async APIs (Promises, async/await, timers, fetch) give you
// CONCURRENCY on a single thread — NOT multi-core JS CPU parallelism.

async function section4() {
  console.log("\n=== CONCEPT 4: Concurrency on One Thread ===");

  function mockApi(name, delayMs) {
    return new Promise((resolve) => {
      setTimeout(() => resolve(`${name} (${delayMs}ms)`), delayMs);
    });
  }

  const t0 = performance.now();
  // Both requests overlap in flight concurrently.
  // Total wall time is ~max(40, 20) = ~40ms, NOT 40 + 20 = 60ms.
  const results = await Promise.all([
    mockApi("UserProfile", 40),
    mockApi("Notifications", 20),
  ]);
  const elapsed = Math.round(performance.now() - t0);

  console.log("Concurrent results:", results);
  console.log(`Total elapsed: ~${elapsed}ms (overlapped, not 60ms)`);
}

// ============================================================================
// CONCEPT 5: Cooperative Multitasking & Event Loop Starvation
// ============================================================================
// JavaScript's main thread uses COOPERATIVE multitasking:
//   - A running JS function CANNOT be pre-empted mid-line by the Event Loop.
//   - Once a function starts, it runs to completion ("run-to-completion"
//     semantics) until its stack empties.
//
// Why `setTimeout(fn, 10)` is a MINIMUM delay, not an exact timer:
//   Suppose you schedule `setTimeout(fn, 10)` and then run a 50ms synchronous
//   CPU loop right after it:
//
//   t=0ms   : setTimeout(fn, 10) registered
//   t=0..50 : while (Date.now() < t0 + 50) {}  <-- Call Stack is BUSY!
//   t=10ms  : OS timer expires; `fn` moves to Task Queue, WAITING.
//   t=50ms  : Busy loop finishes; Call Stack empties.
//   t=50ms+ : Event Loop finally pushes `fn` onto the Call Stack!
//
// Result: A "10ms" timer fires at >= 50ms!
// Worse yet: infinite `while (true) {}` or recursive microtasks starve timers,
// I/O callbacks, and UI repaints permanently.

async function section5() {
  console.log("\n=== CONCEPT 5: Sync CPU Blocking Delays Async Timers ===");
  const t0 = performance.now();
  const events = [];

  await new Promise((resolve) => {
    setTimeout(() => {
      events.push(`Timer(10ms) actually ran at ~${Math.round(performance.now() - t0)}ms`);
      resolve();
    }, 10);

    // Simulate heavy synchronous CPU work (~45ms) blocking the Call Stack
    const stopAt = performance.now() + 45;
    while (performance.now() < stopAt) {
      // Main thread trapped here; timer cannot interrupt!
    }
    events.push(`Sync CPU loop finished at ~${Math.round(performance.now() - t0)}ms`);
  });

  for (const e of events) console.log(" ", e);
}

// ============================================================================
// CONCEPT 6: Chunking Heavy Synchronous Work (Yielding to the Event Loop)
// ============================================================================
// What if you MUST process 50,000 items in JS without freezing the UI or
// starving incoming requests?
//
// Strategy: Time-slicing / Chunking!
//   Process N items synchronously, then `await yieldToEventLoop()` (e.g., via
//   `setTimeout(resolve, 0)` or `scheduler.yield()` in modern browsers).
//   That exits the current macrotask, lets the Event Loop service pending
//   timers/clicks/I/O, and resumes the next chunk on a fresh task turn!
//
// Note: Why yield with a macrotask (`setTimeout`) rather than `Promise.resolve()`?
//   Because the Event Loop drains ALL microtasks before moving to the next
//   macrotask or browser paint! Yielding with a microtask would NOT let timers,
//   I/O, or UI paints run between chunks.

function yieldToEventLoop() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function chunkedMap(items, mapper, chunkSize = 3) {
  const result = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    const slice = items.slice(i, i + chunkSize);
    for (const item of slice) {
      result.push(mapper(item));
    }
    if (i + chunkSize < items.length) {
      await yieldToEventLoop();
    }
  }
  return result;
}

async function section6() {
  console.log("\n=== CONCEPT 6: Chunking Work to Keep Event Loop Responsive ===");
  let timerInterleaved = false;

  const timerPromise = new Promise((resolve) => {
    setTimeout(() => {
      timerInterleaved = true;
      console.log("  [Interleaved] Pending timer executed between chunks!");
      resolve();
    }, 0);
  });

  const mapped = await chunkedMap([1, 2, 3, 4, 5, 6, 7], (n) => n * 10, 2);
  await timerPromise;

  console.log("  Chunked result:", mapped);
  console.log("  Did timer run without waiting for all chunks?", timerInterleaved);
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Realistic Scenario: An e-commerce order batch processor that combines:
//   1. Synchronous input validation (fast, zero async overhead).
//   2. Concurrent non-blocking mock API calls (`Promise.all`) for inventory & fraud.
//   3. Chunked report formatting (`chunkedMap`) so large batches yield cleanly.
//
// Summary Table:
//   +-------------------------+--------------------+-------------------------+
//   | Work Type               | Best Execution     | Why                     |
//   +-------------------------+--------------------+-------------------------+
//   | Fast local validation   | Synchronous        | Zero scheduling cost    |
//   | Independent I/O calls   | Concurrent async   | Overlaps wait latency   |
//   | Large CPU array loop    | Chunked async      | Prevents loop starvation|
//   | Heavy math/crypto/image | Worker Thread      | True multi-core parallel|
//   +-------------------------+--------------------+-------------------------+

async function section7() {
  console.log("\n=== SECTION 7: Putting Everything Together ===");

  const mockCheck = (service, ms) =>
    new Promise((res) => setTimeout(() => res({ service, ok: true }), ms));

  const batch = [
    { id: "A1", amount: 120 },
    { id: "A2", amount: 250 },
    { id: "A3", amount: 90 },
    { id: "A4", amount: 400 },
  ];

  // 1. Sync validation
  const validOrders = batch.filter((o) => o.amount > 0);

  // 2. Concurrent I/O checks
  const t0 = performance.now();
  const [inventory, fraud] = await Promise.all([
    mockCheck("InventoryService", 20),
    mockCheck("FraudService", 25),
  ]);

  // 3. Chunked non-blocking report generation
  const receipts = await chunkedMap(
    validOrders,
    (o) => `${o.id}:$${o.amount}`,
    2
  );

  console.log("Checks:", inventory.service, "&", fraud.service, "passed");
  console.log("Receipts:", receipts, `| Elapsed ~${Math.round(performance.now() - t0)}ms`);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Call Stack, Queues & Event Loop  (See 2.02)
//   2. Callbacks & Inversion of Control (See 2.03)
//   3. Promises & Chaining Internals    (See 2.04, 2.05)
//   4. Async/Await & Error Handling     (See 2.06)
//   5. Sequential vs Parallel Patterns  (See 2.07)
//   6. Timers & Scheduling APIs         (See 2.11)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why is JavaScript called single-threaded yet non-blocking?
//     -> One Call Stack executes JS one instruction at a time, while the host
//        runtime (Browser/Node.js) offloads I/O & timers and queues callbacks
//        for the Event Loop once the stack empties.
//
// Q2: What is the difference between concurrency and parallelism?
//     -> Concurrency is overlapping/interleaving multiple tasks over time on
//        one thread; parallelism is running multiple tasks at the exact same
//        physical instant across multiple CPU cores (e.g., Workers).
//
// Q3: Predict the output order:
//       console.log("A");
//       setTimeout(() => console.log("B"), 0);
//       Promise.resolve().then(() => console.log("C"));
//       console.log("D");
//     -> A, D, C, B (sync first -> microtask Promise.then -> macrotask timer).
//
// Q4: If `setTimeout(fn, 10)` is followed by a 60ms `while` loop, when can `fn`
//     run at the earliest?
//     -> At >= 60ms, because JS is run-to-completion and the Event Loop cannot
//        push `fn` until the Call Stack is empty.
//
// Q5: Why should `chunkedMap` yield with `setTimeout(..., 0)` instead of
//     `Promise.resolve()`?
//     -> Microtasks drain completely before the next macrotask/render; yielding
//        via macrotask actually gives other timers, I/O, and UI events a turn.
//
// Q6 (Coding): Write `measureParallelVsSequential(tasks)` that demonstrates how
//     two 25ms async tasks take ~50ms sequentially vs ~25ms concurrently.

async function section9() {
  console.log("\n=== SECTION 9: Quiz Verification ===");

  // Verify Q3
  const order = [];
  await new Promise((resolve) => {
    order.push("A");
    setTimeout(() => {
      order.push("B");
      resolve();
    }, 0);
    Promise.resolve().then(() => order.push("C"));
    order.push("D");
  });
  console.log("Q3 Verified Order:", order.join(" -> "));

  // Verify Q6
  const task = (ms) => new Promise((r) => setTimeout(r, ms));
  const tSeq = performance.now();
  await task(25);
  await task(25);
  const seqMs = Math.round(performance.now() - tSeq);

  const tPar = performance.now();
  await Promise.all([task(25), task(25)]);
  const parMs = Math.round(performance.now() - tPar);

  console.log(`Q6 Sequential: ~${seqMs}ms | Concurrent: ~${parMs}ms`);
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
