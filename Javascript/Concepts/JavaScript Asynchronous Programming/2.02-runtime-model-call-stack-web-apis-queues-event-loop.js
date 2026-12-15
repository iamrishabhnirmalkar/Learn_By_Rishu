/**
 * ============================================================================
 * 2.2 The JS Runtime Model: Call Stack, Web APIs, Queues & Event Loop
 *     — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand the JavaScript runtime architecture from the perspective of
 * a systems-minded engineer, tracing every frame, queue, and Event Loop tick.
 *
 * We will break this topic into 6 core concepts:
 *   1. JS Engine vs Host Runtime Environment (Big-Picture Architecture)
 *   2. Call Stack (LIFO) & Memory Heap (and Stack Overflow vs Async Trampoline)
 *   3. Web APIs / Node.js Host APIs (Where Async Work Actually Waits)
 *   4. Macrotask (Task) Queue vs Microtask Queue (Priority & Drain Rules)
 *   5. The Event Loop Tick Lifecycle & `async/await` Microtask Desugaring
 *   6. Node.js Event Loop Phases (`process.nextTick`, Promises, `setImmediate`)
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 2.02-runtime-model-call-stack-web-apis-queues-event-loop.js
 */

async function runSections(sections) {
  for (const section of sections) {
    await section();
  }
}

// ============================================================================
// CONCEPT 1: JS Engine vs Host Runtime Environment
// ============================================================================
// A common misconception is that `setTimeout`, `fetch`, and `fs.readFile` live
// inside the JavaScript language or V8 engine. They do NOT!
//   - ECMAScript / V8 Engine provides: Call Stack, Memory Heap, Execution
//     Contexts, Garbage Collector, Promises, and the Job (Microtask) Queue.
//   - Host Environment (Browser or Node.js) provides: Timers, DOM/Fetch or
//     fs/net, Task Queues, and the Event Loop wiring it all together.
//
//   +-----------------------------------------------------------------------+
//   |                      HOST RUNTIME (Browser / Node.js)                 |
//   |                                                                       |
//   |   +--------------------+       +----------------------------------+   |
//   |   |    Memory Heap     |       |  Host / Web APIs / libuv         |   |
//   |   | (Objects, Closures)|       |  setTimeout, fetch, DOM, fs, net |   |
//   |   +--------------------+       +----------------------------------+   |
//   |   |     Call Stack     |                       |                      |
//   |   |  (1 frame at top)  |                       v                      |
//   |   +--------------------+       +----------------------------------+   |
//   |            ^                   | Macrotask (Task) Queue           |   |
//   |            |                   | [setTimeout cb, I/O cb, UI...]   |   |
//   |            |                   +----------------------------------+   |
//   |      +------------+                            ^                      |
//   |      | Event Loop |<---------------------------+                      |
//   |      +------------+                                                   |
//   |            ^                   +----------------------------------+   |
//   |            +-------------------| Microtask Queue (High Priority)  |   |
//   |                                | [Promise.then, queueMicrotask]   |   |
//   |                                +----------------------------------+   |
//   +-----------------------------------------------------------------------+

async function section1() {
  console.log("=== CONCEPT 1: Engine vs Host Runtime Capabilities ===");
  const hasCorePromises = typeof Promise === "function";
  const hasTimers = typeof setTimeout === "function";
  const isNode = typeof process !== "undefined" && Boolean(process.versions?.node);
  console.log("Core JS Promises available?", hasCorePromises);
  console.log("Host timers available?", hasTimers, "| Node runtime?", isNode);
}

// ============================================================================
// CONCEPT 2: Call Stack (LIFO) & Memory Heap (and Stack Safety)
// ============================================================================
// - Memory Heap: Unstructured memory region where objects, arrays, functions,
//   and closure lexical environments are allocated and garbage-collected.
// - Call Stack: LIFO (Last In, First Out) stack of Execution Contexts (frames).
//   Every function call pushes a frame; every `return` (or uncaught throw)
//   pops a frame.
//
// Stack trace for `first()` -> `second()` -> `third()`:
//   Push main()   -> [main]
//   Push first()  -> [main, first]
//   Push second() -> [main, first, second]
//   Push third()  -> [main, first, second, third]  <-- active frame
//   Pop third()   -> [main, first, second]
//   Pop second()  -> [main, first]
//   Pop first()   -> [main]
//
// Why Synchronous Recursion Overflows, While `setTimeout` Recursion Doesn't:
//   - Deep sync recursion keeps pushing frames without returning ->
//     `RangeError: Maximum call stack size exceeded`.
//   - Scheduling the next step via `setTimeout(step, 0)` returns immediately,
//     popping the current frame; the next step runs later on a FRESH stack!

async function section2() {
  console.log("\n=== CONCEPT 2: Call Stack LIFO & Async Stack-Frame Reset ===");

  function third() {
    console.log("  Inside third() (top of stack)");
  }
  function second() {
    third();
    console.log("  Resumed second()");
  }
  function first() {
    second();
    console.log("  Resumed first()");
  }
  first();

  function syncCountdown(n) {
    if (n === 0) return "done";
    return syncCountdown(n - 1);
  }

  try {
    syncCountdown(100000);
  } catch (err) {
    console.log("  Sync deep recursion threw:", err.name);
  }

  await new Promise((resolve) => {
    function asyncCountdown(n) {
      if (n === 0) {
        console.log("  Async scheduled countdown finished on fresh stack frames");
        resolve();
        return;
      }
      setTimeout(() => asyncCountdown(n - 1), 0);
    }
    asyncCountdown(4);
  });
}

// ============================================================================
// CONCEPT 3: Web APIs / Node Host APIs
// ============================================================================
// When JS calls an async host API (`setTimeout`, `fetch`, `fs.readFile`), the
// engine hands the callback and parameters over to the runtime:
//   - Browser: C++ subsystems (timer thread, network stack, DOM event system).
//   - Node.js: libuv event loop + OS async I/O (epoll/kqueue/IOCP) + worker
//     threadpool (default 4 threads for fs, dns.lookup, zlib, crypto).
//
// Crucially: Host APIs NEVER directly interrupt the Call Stack to invoke your
// callback! When finished, they can ONLY enqueue the callback into a queue.

async function section3() {
  console.log("\n=== CONCEPT 3: Host APIs Enqueue Callbacks, Never Interrupt ===");
  const log = [];

  await new Promise((resolve) => {
    setTimeout(() => {
      log.push("Host timer callback ran after stack emptied");
      resolve();
    }, 5);

    log.push("Synchronous code finishes before host callback can enter stack");
  });

  console.log(" ", log.join(" -> "));
}

// ============================================================================
// CONCEPT 4: Macrotask Queue vs Microtask Queue
// ============================================================================
// Not all queued callbacks have equal priority! There are two main tiers:
//
//   +-------------------+---------------------------------+------------------+
//   | Queue             | Sources                         | Drain Behavior   |
//   +-------------------+---------------------------------+------------------+
//   | Microtask Queue   | Promise `.then/.catch/.finally`,| Drains COMPLETELY|
//   | (Higher Priority) | `queueMicrotask()`,             | (including newly |
//   |                   | `MutationObserver`, `await`     | added microtasks)|
//   |                   | continuations                   | after EVERY task |
//   +-------------------+---------------------------------+------------------+
//   | Macrotask (Task)  | `setTimeout`, `setInterval`,    | Executes ONE task|
//   | Queue             | `setImmediate` (Node), I/O cbs, | per Event Loop   |
//   | (Normal Priority) | UI click/input/message events   | turn, then yields|
//   +-------------------+---------------------------------+------------------+
//
// DANGER (Microtask Starvation):
//   If a microtask keeps scheduling another microtask forever, the Microtask
//   Queue NEVER empties, so the Event Loop can NEVER move on to macrotasks
//   (timers, I/O) or browser rendering!

async function section4() {
  console.log("\n=== CONCEPT 4: Microtasks Drain Completely Before Macrotasks ===");
  const out = [];

  await new Promise((resolve) => {
    setTimeout(() => {
      out.push("macro-1");
      Promise.resolve().then(() => out.push("micro-inside-macro-1"));
    }, 0);

    setTimeout(() => {
      out.push("macro-2");
      resolve();
    }, 0);

    Promise.resolve().then(() => {
      out.push("micro-1");
      queueMicrotask(() => out.push("micro-2 (nested)"));
    });

    out.push("sync");
  });

  console.log("  Order:", out.join(" -> "));
  // sync -> micro-1 -> micro-2 (nested) -> macro-1 -> micro-inside-macro-1 -> macro-2
}

// ============================================================================
// CONCEPT 5: The Event Loop Tick Lifecycle & `async/await` Desugaring
// ============================================================================
// Event Loop Algorithm (Mental Model):
//   Loop forever while work remains:
//     1. Execute current synchronous script / ONE macrotask until Call Stack is empty.
//     2. Drain the ENTIRE Microtask Queue (FIFO) until empty.
//        (If a microtask queues another microtask, run it in THIS same drain!)
//     3. (Browser only) If ~16.6ms (60Hz) has passed & needed:
//          run `requestAnimationFrame` -> Style/Layout -> Paint.
//     4. Pick the next ready macrotask from a Task Queue -> go to step 1.
//
// How `async/await` fits into this model:
//   - Everything inside an `async` function BEFORE the first `await` runs
//     SYNCHRONOUSLY when called!
//   - `await expr` evaluates `expr` synchronously, wraps it in
//     `Promise.resolve(expr)`, suspends the `async` function, and schedules the
//     continuation (everything AFTER `await`) as a `.then()` MICROTASK!

async function section5() {
  console.log("\n=== CONCEPT 5: Tracing async/await + Promise + setTimeout ===");
  const out = [];

  async function async2() {
    out.push("async2");
  }

  async function async1() {
    out.push("async1-start");
    await async2();
    out.push("async1-after-await"); // Microtask!
  }

  await new Promise((resolve) => {
    out.push("script-start");
    setTimeout(() => {
      out.push("setTimeout");
      resolve();
    }, 0);

    async1();

    new Promise((res) => {
      out.push("promise-executor");
      res();
    }).then(() => out.push("promise-then"));

    out.push("script-end");
  });

  console.log("  Order:", out.join(" -> "));
  // script-start -> async1-start -> async2 -> promise-executor -> script-end
  // -> async1-after-await -> promise-then -> setTimeout
}

// ============================================================================
// CONCEPT 6: Node.js Event Loop Phases (`nextTick`, Promises, `setImmediate`)
// ============================================================================
// Node.js (via libuv) runs macrotasks in distinct phases per loop iteration:
//
//   +-----------------------------------------------------------------------+
//   |  1. timers          (setTimeout / setInterval callbacks ready)        |
//   |  2. pending cbs     (deferred system/TCP error callbacks)             |
//   |  3. idle, prepare   (internal libuv housekeeping)                     |
//   |  4. poll            (retrieve new I/O events; fs/network callbacks)   |
//   |  5. check           (setImmediate callbacks!)                         |
//   |  6. close cbs       (socket.on('close'), etc.)                        |
//   +-----------------------------------------------------------------------+
//
// Between EVERY phase transition (and after current JS operation):
//   1. `process.nextTick` queue drains FIRST (highest priority in Node!).
//   2. Promise Microtask queue (`Promise.then`, `queueMicrotask`) drains NEXT.
//
// Classic Node.js Interview Trap: `setTimeout(fn, 0)` vs `setImmediate(fn)`
//   - At top-level module code: order is NON-DETERMINISTIC (depends on process
//     startup timing vs 1ms minimum timer clamp).
//   - Inside an I/O or timer callback (poll/timers phase): `check` phase comes
//     immediately after `poll`, BEFORE the next `timers` phase — so
//     `setImmediate` is GUARANTEED to run BEFORE `setTimeout(..., 0)`!

async function section6() {
  console.log("\n=== CONCEPT 6: Node.js nextTick, Microtasks & setImmediate ===");
  const out = [];

  await new Promise((resolve) => {
    // Enter a timer/I/O callback so phase order is deterministic
    setTimeout(() => {
      setTimeout(() => out.push("setTimeout(0)"), 0);
      setImmediate(() => out.push("setImmediate"));
      Promise.resolve().then(() => out.push("Promise.then"));
      process.nextTick(() => out.push("process.nextTick"));
      out.push("sync-inside-callback");

      setTimeout(resolve, 25);
    }, 5);
  });

  console.log("  Order inside callback:", out.join(" -> "));
  // sync-inside-callback -> process.nextTick -> Promise.then -> setImmediate -> setTimeout(0)
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// A single integrated execution trace combining:
//   - Call Stack synchronous frames
//   - `process.nextTick` (Node priority queue)
//   - `Promise.then` & `async/await` (Microtask queue)
//   - `setImmediate` & `setTimeout` (Node macrotask phases)
//
// Priority Cheat Sheet:
//   +------+-------------------------+------------------------------------+
//   | Rank | Mechanism               | Queue / Phase                      |
//   +------+-------------------------+------------------------------------+
//   |  1   | Synchronous JS          | Call Stack (immediate)             |
//   |  2   | process.nextTick        | Node nextTick queue                |
//   |  3   | Promise / queueMicrotask| Microtask queue                    |
//   |  4   | setImmediate (after I/O)| Node check phase (macrotask)       |
//   |  5   | setTimeout(fn, 0)       | Timers phase (macrotask)           |
//   +------+-------------------------+------------------------------------+

async function section7() {
  console.log("\n=== SECTION 7: Putting Everything Together ===");
  const trace = [];

  async function job() {
    trace.push("job-sync");
    await Promise.resolve();
    trace.push("job-resumed-microtask");
  }

  await new Promise((resolve) => {
    setTimeout(() => {
      setTimeout(() => {
        trace.push("timer-macrotask");
        resolve();
      }, 0);
      setImmediate(() => trace.push("immediate-check-phase"));
      job();
      process.nextTick(() => trace.push("nextTick"));
      trace.push("outer-sync-end");
    }, 5);
  });

  console.log("Integrated trace:");
  trace.forEach((step, idx) => console.log(`  ${idx + 1}. ${step}`));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Synchronous vs Asynchronous Basics   (See 2.01)
//   2. Callbacks & Zalgo Prevention         (See 2.03)
//   3. Promise Internals & Chaining         (See 2.04)
//   4. Async/Await Mechanics                (See 2.06)
//   5. Timers, Clamping & Scheduling APIs   (See 2.11)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Does the Event Loop execute JavaScript callbacks itself?
//     -> No. It coordinates moving eligible callbacks from queues onto the
//        Call Stack once the Call Stack is empty.
//
// Q2: If Microtask A queues Microtask B while Macrotask X is already waiting,
//     which runs next: Microtask B or Macrotask X?
//     -> Microtask B! The entire Microtask Queue drains before the next macrotask.
//
// Q3: Predict the output:
//       console.log("1");
//       setTimeout(() => console.log("2"), 0);
//       Promise.resolve().then(() => console.log("3"));
//       queueMicrotask(() => console.log("4"));
//       console.log("5");
//     -> 1, 5, 3, 4, 2 (Promise.then and queueMicrotask share FIFO microtask queue).
//
// Q4: Inside an `fs.readFile` callback in Node.js, which fires first:
//     `setTimeout(fn, 0)` or `setImmediate(fn)`?
//     -> `setImmediate(fn)`, because the `check` phase follows `poll` directly.
//
// Q5: Why does `async function f() { console.log("A"); await 1; console.log("B"); }`
//     log "A" synchronously?
//     -> An `async` function runs synchronously until its first `await` expression.
//
// Q6 (Coding): Write a small probe that proves microtasks run inside a
//     macrotask BEFORE the second waiting macrotask starts.

async function section9() {
  console.log("\n=== SECTION 9: Quiz Verification ===");

  // Verify Q3
  const q3 = [];
  await new Promise((resolve) => {
    q3.push("1");
    setTimeout(() => {
      q3.push("2");
      resolve();
    }, 0);
    Promise.resolve().then(() => q3.push("3"));
    queueMicrotask(() => q3.push("4"));
    q3.push("5");
  });
  console.log("Q3 Verified:", q3.join(", "));

  // Verify Q6
  const q6 = [];
  await new Promise((resolve) => {
    setTimeout(() => {
      q6.push("T1");
      queueMicrotask(() => q6.push("T1-microtask"));
    }, 0);
    setTimeout(() => {
      q6.push("T2");
      resolve();
    }, 0);
  });
  console.log("Q6 Verified:", q6.join(" -> "));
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
