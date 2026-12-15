/**
 * ============================================================================
 * 2.4 Promises, States and Chaining — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand Promises from the perspective of how the ECMAScript spec
 * actually implements them — as a one-time state machine + microtask pipeline.
 *
 * We will break this topic into 6 core concepts:
 *   1. Promise State Machine & Immutability (`pending`, `fulfilled`, `rejected`)
 *   2. The Promise Constructor (`new Promise(executor)`) — Sync Executor vs Async `.then`
 *   3. Chaining Rules (`.then`, `.catch`, `.finally` Always Return a New Promise)
 *   4. Value Passthrough, Error Propagation, Recovery & `.finally()` Quirks
 *   5. Sync Executor Throws vs Async Callback Throws (Avoid Unhandled Rejections)
 *   6. Thenables, Assimilation, `Promise.withResolvers()` & Custom `MyPromise`
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 2.04-promises-states-and-chaining.js
 */

async function runSections(sections) {
  for (const section of sections) {
    await section();
  }
}

// ============================================================================
// CONCEPT 1: Promise State Machine & Immutability
// ============================================================================
// What is a Promise?
//   A Promise is an object representing the eventual completion or failure of
//   an asynchronous operation and its resulting value.
//
// State Transition Diagram (One-Way & Permanent!):
//
//                        resolve(value)
//                   +---------------------> [ fulfilled ] (value)
//   [ pending ] ----+
//                   +---------------------> [ rejected  ] (reason)
//                        reject(reason)
//
// Key Terminology:
//   - `pending`   : Initial state; neither fulfilled nor rejected.
//   - `fulfilled` : Operation succeeded with a `value`.
//   - `rejected`  : Operation failed with a `reason` (typically an `Error`).
//   - `settled`   : Either `fulfilled` OR `rejected`.
//   - `resolved`  : Locked-in fate! Note a subtle spec distinction: if you call
//                   `resolve(anotherPendingPromise)`, the outer Promise is
//                   "resolved" (bound to `anotherPromise`), even though it is
//                   still `pending` until `anotherPromise` settles!
//
// Immutability Guarantee:
//   Once a Promise settles, its state and value/reason can NEVER change again.
//   Any subsequent `resolve(...)` or `reject(...)` calls are silently ignored.

async function section1() {
  console.log("=== CONCEPT 1: Promise States & Immutability ===");

  const p = new Promise((resolve, reject) => {
    resolve("First win");
    resolve("Ignored second resolve");
    reject(new Error("Ignored late reject"));
  });

  console.log("Settled value (first call wins forever):", await p);
}

// ============================================================================
// CONCEPT 2: Synchronous Executor vs Asynchronous Reactions
// ============================================================================
// Common Misconception:
//   "Everything inside `new Promise(...)` runs asynchronously."
//   FALSE!
//
// What actually happens when `new Promise(executor)` executes:
//   1. The `executor` function runs SYNCHRONOUSLY and IMMEDIATELY before
//      `new Promise(...)` even finishes constructing!
//   2. Calling `resolve(val)` sets the internal state/value — it does NOT `return`
//      from the executor function! Lines after `resolve(val)` still run.
//   3. `.then(onFulfilled, onRejected)` NEVER runs its callback synchronously,
//      even if the Promise is ALREADY fulfilled! Reactions are ALWAYS queued on
//      the Microtask Queue.

async function section2() {
  console.log("\n=== CONCEPT 2: Sync Executor vs Async .then() Microtasks ===");
  const trace = [];

  const p = new Promise((resolve) => {
    trace.push("1. executor-start (sync)");
    resolve("4. then-reaction (microtask)");
    trace.push("2. after-resolve-inside-executor (still sync!)");
  });

  const reactionDone = p.then((val) => {
    trace.push(val);
  });

  trace.push("3. right-after-new-Promise (sync)");
  await reactionDone;

  for (const step of trace) console.log(" ", step);
}

// ============================================================================
// CONCEPT 3: `.then()`, `.catch()`, `.finally()` & Chaining Mechanics
// ============================================================================
// Every `.then()`, `.catch()`, and `.finally()` returns a BRAND NEW Promise `p2`!
// What `p2` settles to depends on what your callback returns or throws:
//
//   +------------------------------+------------------------------------------+
//   | Callback Behavior            | Downstream Promise (`p2`) Fate           |
//   +------------------------------+------------------------------------------+
//   | Returns normal value `x`     | `p2` fulfills with `x`                   |
//   | Returns nothing (`undefined`)| `p2` fulfills with `undefined`           |
//   | Returns a Promise `q`        | `p2` adopts `q`'s state & value/reason   |
//   | Throws an error `err`        | `p2` rejects with `err`                  |
//   | Handler omitted / non-fn     | Value or rejection passes straight through|
//   +------------------------------+------------------------------------------+
//
// Note: `.catch(fn)` is literally syntactic sugar for `.then(undefined, fn)`.
// Note: `.then(onOk, onErr)` vs `.then(onOk).catch(onErr)`:
//   - In `.then(onOk, onErr)`, `onErr` ONLY catches errors from the upstream
//     Promise — it does NOT catch errors thrown inside `onOk`!
//   - In `.then(onOk).catch(onErr)`, `.catch` catches BOTH upstream rejections
//     AND errors thrown inside `onOk`.

async function section3() {
  console.log("\n=== CONCEPT 3: .then(ok, err) vs .then(ok).catch(err) ===");

  // 1. .then(ok, err) misses errors thrown inside `ok`
  await Promise.resolve("ok")
    .then(
      () => {
        throw new Error("Thrown inside onFulfilled");
      },
      (err) => {
        console.log("Never reached:", err.message);
      }
    )
    .catch((err) => {
      console.log("Caught by trailing .catch():", err.message);
    });

  // 2. Returning a Promise flattens automatically
  const doubled = await Promise.resolve(21).then(
    (n) => new Promise((res) => setTimeout(() => res(n * 2), 10))
  );
  console.log("Flattened nested Promise result:", doubled);
}

// ============================================================================
// CONCEPT 4: Passthrough, Recovery & `.finally()` Quirks
// ============================================================================
// 1. Value / Error Passthrough:
//    If you pass a non-function to `.then(null)` or `.then(123)`, JS ignores it
//    and forwards the previous value/rejection untouched!
//
// 2. Rejection Recovery:
//    Returning a normal value from `.catch(err => fallback)` RECOVERS the chain
//    back to the `fulfilled` state for downstream `.then()` steps!
//
// 3. `.finally(cb)` Rules (Common Interview Trap!):
//    - `cb` receives NO arguments (`cb()`).
//    - Its normal return value is IGNORED — the original fulfillment value or
//      rejection reason passes through untouched!
//    - EXCEPTION: If `cb` THROWS or returns a REJECTED Promise, that new error
//      OVERRIDES the original result/error!

async function section4() {
  console.log("\n=== CONCEPT 4: Passthrough, Recovery & .finally() Rules ===");

  const finalVal = await Promise.resolve(1)
    .then((x) => x + 1) // 2
    .then(null) // non-function: passes 2 through!
    .then((x) => {
      throw new Error(`Boom at ${x}`);
    })
    .then((x) => x + 100) // skipped due to rejection
    .catch((err) => {
      console.log("  Recovered from:", err.message);
      return 50; // recovers chain to fulfilled(50)!
    })
    .finally(() => {
      console.log("  finally() ran (return value below is ignored)");
      return 9999; // ignored!
    })
    .then((x) => x * 2); // 50 * 2 = 100

  console.log("  Final chain value:", finalVal);
}

// ============================================================================
// CONCEPT 5: Sync Executor Throws vs Async Callback Throws
// ============================================================================
// Inside `new Promise((resolve, reject) => { ... })`:
//   - The Promise constructor wraps the synchronous execution of `executor` in
//     an implicit `try/catch` and automatically calls `reject(err)` if a
//     synchronous error is thrown.
//   - HOWEVER, if an error is thrown inside a `setTimeout` callback inside the
//     executor, that `throw` happens on a FUTURE tick outside the constructor's
//     `try/catch` — turning into an uncaught exception!
//   - Always wrap async callbacks or call `reject(err)` explicitly.

async function section5() {
  console.log("\n=== CONCEPT 5: Sync Throw vs Explicit Async reject() ===");

  const pSync = new Promise(() => {
    throw new Error("Sync executor throw auto-rejects");
  });
  await pSync.catch((e) => console.log("  Caught 1:", e.message));

  const pAsync = new Promise((_, reject) => {
    setTimeout(() => {
      // Throwing here would crash; calling reject() rejects the Promise cleanly
      reject(new Error("Async callback must call reject()"));
    }, 10);
  });
  await pAsync.catch((e) => console.log("  Caught 2:", e.message));
}

// ============================================================================
// CONCEPT 6: Thenables, `Promise.withResolvers()` & Custom `MyPromise`
// ============================================================================
// 1. Thenables:
//    Any object or function with a callable `.then(resolve, reject)` method is
//    a "thenable". `Promise.resolve(thenable)` and `await thenable` assimilate
//    it into a genuine native Promise.
//
// 2. `Promise.withResolvers()` (ES2024):
//    Returns `{ promise, resolve, reject }` directly, avoiding awkward external
//    `let res, rej; new Promise((r, j) => { res = r; rej = j; })` boilerplate.
//
// 3. Minimal `MyPromise` Implementation (Understanding Chaining Internals):
//    Notice how `.then()` stores `{ onFulfilled, onRejected, resolve, reject }`
//    for the *downstream* Promise and schedules execution via `queueMicrotask`.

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

async function section6() {
  console.log("\n=== CONCEPT 6: Thenables, withResolvers & MyPromise ===");

  const customThenable = {
    then(resolve) {
      setTimeout(() => resolve("Assimilated custom thenable!"), 10);
    },
  };
  console.log(" ", await customThenable);

  const { promise, resolve } = Promise.withResolvers();
  setTimeout(() => resolve("Resolved externally via Promise.withResolvers"), 10);
  console.log(" ", await promise);

  await new Promise((done) => {
    new MyPromise((res) => setTimeout(() => res(10), 10))
      .then((n) => new MyPromise((res) => setTimeout(() => res(n * 3), 10)))
      .then((n) => {
        console.log("  MyPromise chained value:", n);
        throw new Error("MyPromise failure");
      })
      .catch((err) => {
        console.log("  MyPromise caught:", err.message);
        done();
      });
  });
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// A deferred job trigger built with `Promise.withResolvers()`, chained through
// validation, simulated fallback recovery on primary failure, and `.finally()`
// audit cleanup.
//
// Promise Methods Quick Reference:
//   +-------------------+--------------------------+-------------------------+
//   | Method            | Receives                 | Return Effect           |
//   +-------------------+--------------------------+-------------------------+
//   | .then(fn)         | Fulfilled value          | New value or Promise    |
//   | .catch(fn)        | Rejection reason         | Recovers unless throws  |
//   | .finally(fn)      | Nothing (0 args)         | Preserves prior outcome |
//   +-------------------+--------------------------+-------------------------+

async function section7() {
  console.log("\n=== SECTION 7: Putting Everything Together ===");

  const job = Promise.withResolvers();
  setTimeout(() => job.resolve({ item: "Laptop", stock: 0 }), 10);

  const result = await job.promise
    .then((order) => {
      if (order.stock === 0) throw new Error(`Out of stock: ${order.item}`);
      return { status: "reserved", item: order.item };
    })
    .catch((err) => {
      console.log("  Primary warehouse failed ->", err.message);
      return { status: "backordered", item: "Laptop", etaDays: 3 };
    })
    .finally(() => {
      console.log("  Audit log flushed (finally preserved recovery object)");
    });

  console.log("  Final order state:", result);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Callbacks & Promise Hell       (See 2.03)
//   2. Promise Combinators            (See 2.05)
//   3. Async/Await & Error Handling   (See 2.06)
//   4. Runtime Queues & Microtasks    (See 2.02)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Once a Promise is fulfilled with `"A"`, what happens if `reject("B")`
//     is called inside the same executor?
//     -> Ignored. A settled Promise is immutable forever.
//
// Q2: Predict output:
//       Promise.resolve(10).finally(() => 99).then(console.log);
//     -> `10` (`.finally` ignores its own normal return value).
//
// Q3: What happens if `.finally()` THROWS an error?
//     -> The downstream Promise rejects with that newly thrown error!
//
// Q4: What does `.then(fn, errHandler)` miss compared to `.then(fn).catch(errHandler)`?
//     -> Errors thrown synchronously or rejected inside `fn` itself!
//
// Q5: What is a thenable?
//     -> Any object or function with a `.then` method; `await` and
//        `Promise.resolve()` assimilate it into a native Promise.
//
// Q6 (Coding): Verify `.finally()` throwing overrides the prior fulfillment value.

async function section9() {
  console.log("\n=== SECTION 9: Quiz Verification ===");

  // Verify Q2
  const q2 = await Promise.resolve(10).finally(() => 99);
  console.log("Q2 Verified (.finally normal return ignored):", q2);

  // Verify Q3
  await Promise.resolve("ok")
    .finally(() => {
      throw new Error("finally blew up");
    })
    .catch((e) => console.log("Q3 Verified (.finally throw overrides):", e.message));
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
