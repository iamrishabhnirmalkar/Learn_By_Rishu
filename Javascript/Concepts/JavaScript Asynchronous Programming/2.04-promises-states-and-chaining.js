/**
 * @Topic 2.4 Promises, States and Chaining
 * @Summary Covers Promise lifecycle states (pending, fulfilled, rejected),
 * immutability, chaining rules, error propagation/recovery, thenables,
 * Promise.withResolvers, and a minimal MyPromise implementation.
 */

async function runDemos(demos) {
  for (const demo of demos) {
    await demo();
  }
}

// ============================================================================
// Q1 (Conceptual): What are the 3 Promise states and what does "settled" mean?
// ============================================================================
/*
 * Answer:
 * - `pending`: Initial state; neither fulfilled nor rejected.
 * - `fulfilled`: Operation completed successfully with a `value`.
 * - `rejected`: Operation failed with a `reason` (usually an Error).
 * - "Settled" = either `fulfilled` or `rejected`. Once settled, a Promise is
 *   immutable: its state and value/reason can NEVER change again.
 */

async function demoQ1() {
  console.log("--- Q1: Promise states & immutability ---");
  const p = new Promise((resolve, reject) => {
    resolve("First win");
    resolve("Ignored second resolve");
    reject(new Error("Ignored reject"));
  });

  console.log("Resolved value:", await p);
}

// ============================================================================
// Q2 (Tricky Puzzle): Synchronous executor vs asynchronous `.then()`
// ============================================================================
/*
 * Question: Predict the output:
 *   const p = new Promise((resolve) => {
 *     out.push("1. executor");
 *     resolve("3. resolved");
 *     out.push("2. after resolve");
 *   });
 *   p.then((val) => out.push(val));
 *   out.push("4. sync end");
 *
 * Answer: "1. executor" -> "2. after resolve" -> "4. sync end" -> "3. resolved"
 * Why:
 * - The executor function runs synchronously during `new Promise(...)`.
 * - `resolve()` does NOT return from the executor; code after it still runs.
 * - `.then()` callbacks are ALWAYS dispatched asynchronously as microtasks.
 */

async function demoQ2() {
  console.log("\n--- Q2: Synchronous executor vs async .then ---");
  const out = [];
  const p = new Promise((resolve) => {
    out.push("1. executor");
    resolve("4. resolved");
    out.push("2. after resolve");
  });

  await p.then((val) => {
    out.push("3. sync-before-then-check"); // Actually runs AFTER sync end below
    out.pop();
    out.push(val);
  });

  // Separate clean demonstration so await doesn't reorder step 3
  const trace = [];
  const p2 = new Promise((resolve) => {
    trace.push("executor");
    resolve("then-value");
    trace.push("after-resolve");
  });
  const done = p2.then((v) => trace.push(v));
  trace.push("sync-end");
  await done;
  console.log("Trace:", trace.join(" -> "));
}

// ============================================================================
// Q3 (Tricky Chaining Puzzle): Value passthrough and `.catch()` recovery
// ============================================================================
/*
 * Question: What is logged at the end of this chain?
 *   Promise.resolve(1)
 *     .then((x) => x + 1)
 *     .then(null) // non-function is ignored (value passes through!)
 *     .then((x) => { throw new Error(`Boom at ${x}`); })
 *     .then((x) => x + 100) // skipped due to rejection
 *     .catch((err) => 50)   // recovers by returning 50!
 *     .then((x) => x * 2)
 *
 * Answer: 100
 * Why:
 * - `.then(nonFunction)` passes the value through transparently.
 * - Rejections skip all fulfillment handlers until the nearest `.catch()`.
 * - Returning a normal value from `.catch()` turns the chain back into fulfilled!
 */

async function demoQ3() {
  console.log("\n--- Q3: Chaining passthrough & catch recovery ---");
  const finalVal = await Promise.resolve(1)
    .then((x) => x + 1)
    .then(null)
    .then((x) => {
      throw new Error(`Boom at ${x}`);
    })
    .then((x) => x + 100)
    .catch((err) => {
      console.log("Recovered from:", err.message);
      return 50;
    })
    .then((x) => x * 2);

  console.log("Final chain value:", finalVal);
}

// ============================================================================
// Q4 (Tricky Error Puzzle): Async throw inside Promise executor
// ============================================================================
/*
 * Question: Does `.catch()` catch an error thrown inside a `setTimeout` inside
 * a Promise constructor?
 *
 * Answer: NO! Synchronous throws inside the executor are automatically turned into
 * rejections, but throws inside async callbacks (like `setTimeout`) happen on
 * a later turn and bypass the executor's implicit try/catch (crashing Node!).
 * Always call `reject(err)` inside async callbacks.
 */

async function demoQ4() {
  console.log("\n--- Q4: Sync throw vs explicit reject inside async callback ---");
  const pSyncThrow = new Promise(() => {
    throw new Error("Sync executor throw IS caught");
  });

  await pSyncThrow.catch((e) => console.log("Caught 1:", e.message));

  const pAsyncReject = new Promise((_, reject) => {
    setTimeout(() => {
      // Throwing here would be uncaught; calling reject() safely rejects the Promise
      reject(new Error("Async callback must call reject()"));
    }, 10);
  });

  await pAsyncReject.catch((e) => console.log("Caught 2:", e.message));
}

// ============================================================================
// Q5 (Coding): Implement a minimal MyPromise supporting chaining
// ============================================================================
/*
 * Question: Implement a simplified Promise class (`MyPromise`) that handles
 * pending -> fulfilled/rejected transitions, async resolution, and `.then()` chaining.
 */

class MyPromise {
  constructor(executor) {
    this.state = "pending";
    this.value = undefined;
    this.handlers = [];

    const settle = (newState, val) => {
      if (this.state !== "pending") return;
      if (newState === "fulfilled" && val instanceof MyPromise) {
        val.then(
          (v) => settle("fulfilled", v),
          (e) => settle("rejected", e)
        );
        return;
      }
      this.state = newState;
      this.value = val;
      queueMicrotask(() => {
        for (const h of this.handlers) this._handle(h);
        this.handlers = [];
      });
    };

    try {
      executor(
        (v) => settle("fulfilled", v),
        (r) => settle("rejected", r)
      );
    } catch (err) {
      settle("rejected", err);
    }
  }

  _handle({ onFulfilled, onRejected, resolve, reject }) {
    if (this.state === "pending") {
      this.handlers.push({ onFulfilled, onRejected, resolve, reject });
      return;
    }
    const cb = this.state === "fulfilled" ? onFulfilled : onRejected;
    if (typeof cb !== "function") {
      (this.state === "fulfilled" ? resolve : reject)(this.value);
      return;
    }
    try {
      resolve(cb(this.value));
    } catch (err) {
      reject(err);
    }
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      const task = { onFulfilled, onRejected, resolve, reject };
      if (this.state === "pending") {
        this.handlers.push(task);
      } else {
        queueMicrotask(() => this._handle(task));
      }
    });
  }

  catch(onRejected) {
    return this.then(undefined, onRejected);
  }
}

function demoQ5() {
  console.log("\n--- Q5: Custom MyPromise chaining ---");
  return new Promise((done) => {
    new MyPromise((resolve) => setTimeout(() => resolve(10), 10))
      .then((n) => new MyPromise((res) => setTimeout(() => res(n * 3), 10)))
      .then((n) => {
        console.log("MyPromise chained value:", n);
        throw new Error("MyPromise failure");
      })
      .catch((err) => {
        console.log("MyPromise caught:", err.message);
        done();
      });
  });
}

// ============================================================================
// Q6 (Conceptual + Coding): Thenables & `Promise.withResolvers()`
// ============================================================================
/*
 * Answer:
 * - A "thenable" is any object/function with a `.then(resolve, reject)` method.
 *   `Promise.resolve(thenable)` and `await thenable` assimilate it into a real Promise.
 * - `Promise.withResolvers()` (ES2024) exposes `{ promise, resolve, reject }`
 *   without wrapping external logic inside the `new Promise(...)` callback.
 */

async function demoQ6() {
  console.log("\n--- Q6: Thenables & Promise.withResolvers() ---");
  const customThenable = {
    then(resolve) {
      setTimeout(() => resolve("Assimilated thenable!"), 10);
    },
  };
  console.log(await customThenable);

  const { promise, resolve } = Promise.withResolvers();
  setTimeout(() => resolve("Resolved externally via withResolvers"), 10);
  console.log(await promise);
}

runDemos([demoQ1, demoQ2, demoQ3, demoQ4, demoQ5, demoQ6]);
