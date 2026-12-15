/**
 * ============================================================================
 * 2.3 Callbacks, Callback Hell & Promise Hell — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand the historical evolution of async JavaScript — why callbacks
 * created real engineering bugs, and how Promises and async/await solved them.
 *
 * We will break this topic into 6 core concepts:
 *   1. Asynchronous Callbacks & Why JS Started With Continuation-Passing
 *   2. Node.js Error-First Callback Convention (`cb(err, result)`)
 *   3. Inversion of Control (IoC) — The Hidden Trust Problem
 *   4. Callback Hell (Pyramid of Doom) — Control Flow & Error Handling Pain
 *   5. Zalgo (Sync/Async Inconsistency) & Fixing It With `queueMicrotask`
 *   6. Promise Hell (Nested `.then()`) vs Flat Chains, `promisify` & `async/await`
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 2.03-callbacks-callback-hell-and-promise-hell.js
 */

async function runSections(sections) {
  for (const section of sections) {
    await section();
  }
}

// ============================================================================
// CONCEPT 1: Asynchronous Callbacks & Continuation-Passing Style
// ============================================================================
// Because JavaScript functions are first-class values, you can pass a function
// ("callback") as an argument to another function to be invoked later when an
// async operation finishes ("Continuation-Passing Style").
//
// Sync Callback vs Async Callback:
//   - Sync callback : `[1, 2, 3].map((x) => x * 2)` -> runs immediately before
//                     `.map()` returns.
//   - Async callback: `setTimeout(cb, 20)` or `fs.readFile(path, cb)` -> runs
//                     on a FUTURE Event Loop tick after the outer function returns.
//
// Why `try { asyncFn(cb); } catch (e) {}` FAILS for Async Callbacks:
//   By the time the async callback executes on a later tick, the `try/catch`
//   stack frame around `asyncFn(cb)` has already popped off the Call Stack!

async function section1() {
  console.log("=== CONCEPT 1: Sync vs Async Callbacks ===");

  const doubled = [1, 2, 3].map((n) => n * 2);
  console.log("Sync callback (.map) finished before next line:", doubled);

  await new Promise((resolve) => {
    console.log("Scheduling async callback...");
    setTimeout(() => {
      console.log("Async callback ran on a later Event Loop tick!");
      resolve();
    }, 15);
    console.log("Outer code continued immediately.");
  });
}

// ============================================================================
// CONCEPT 2: Node.js Error-First Callback Convention (`cb(err, result)`)
// ============================================================================
// Since `throw` inside an async callback cannot reach the caller's `try/catch`,
// Node.js standardized the "error-first callback" (errback) convention:
//
//   function readRecord(id, callback) {
//     if (invalid) return callback(new Error("..."));
//     callback(null, data);
//   }
//
// Contract rules:
//   1. The callback is ALWAYS the LAST parameter.
//   2. The FIRST argument is the error (`null` or `undefined` if successful).
//   3. The SECOND argument is the success payload (omitted on error).
//   4. Always `return callback(err)` on early error so you don't accidentally
//      keep running and invoke the callback a SECOND time!

function fetchUserCb(id, cb) {
  setTimeout(() => {
    if (id <= 0) return cb(new Error(`Invalid user id: ${id}`));
    cb(null, { id, name: "Aarav", tier: "pro" });
  }, 10);
}

async function section2() {
  console.log("\n=== CONCEPT 2: Error-First Callback Convention ===");

  await new Promise((resolve) => {
    fetchUserCb(1, (err, user) => {
      if (err) {
        console.log("Unexpected error:", err.message);
      } else {
        console.log("Success payload:", user);
      }
      resolve();
    });
  });

  await new Promise((resolve) => {
    fetchUserCb(-5, (err, user) => {
      if (err) {
        console.log("Handled error-first failure:", err.message, "| user:", user);
      }
      resolve();
    });
  });
}

// ============================================================================
// CONCEPT 3: Inversion of Control (IoC) — The Hidden Trust Problem
// ============================================================================
// The deepest problem with callbacks is NOT indentation — it is INVERSION OF
// CONTROL!
//
// When you pass `chargeCard(order, myCallback)` to a third-party utility:
//   - YOU give up control over WHEN, HOW MANY TIMES, and WITH WHAT ARGUMENTS
//     `myCallback` runs.
//   - Possible bugs in the utility:
//       1. Calls your callback TWICE (double-charging a customer!).
//       2. NEVER calls your callback (your flow hangs forever).
//       3. Calls your callback synchronously when cached, async otherwise.
//       4. Swallows exceptions or passes both `err` and `result`.
//
// Why Promises fixed IoC:
//   With a Promise, the utility only resolves/rejects once (immutable state
//   machine), and YOU retain control over `.then()` scheduling on the
//   microtask queue.

function once(fn) {
  let called = false;
  return function (...args) {
    if (called) return;
    called = true;
    return fn.apply(this, args);
  };
}

async function section3() {
  console.log("\n=== CONCEPT 3: Inversion of Control & once() Guard ===");

  function buggyPaymentGateway(amount, cb) {
    setTimeout(() => {
      cb(null, { charged: amount, txId: "TX-1" });
      cb(null, { charged: amount, txId: "TX-1-DUPLICATE" }); // Buggy double call!
    }, 10);
  }

  let chargeCount = 0;
  await new Promise((resolve) => {
    const safeHandler = once((err, receipt) => {
      if (!err) {
        chargeCount += 1;
        console.log("Protected receipt processed:", receipt);
      }
      setTimeout(resolve, 15);
    });
    buggyPaymentGateway(500, safeHandler);
  });

  console.log("Total times handler actually executed:", chargeCount);
}

// ============================================================================
// CONCEPT 4: Callback Hell (Pyramid of Doom)
// ============================================================================
// When async step 2 needs step 1's output, and step 3 needs step 2's output,
// callbacks nest deeper and deeper rightward:
//
//   step1((e1, r1) => {
//     if (e1) return handleError(e1);
//     step2(r1, (e2, r2) => {
//       if (e2) return handleError(e2);
//       step3(r2, (e3, r3) => {
//         if (e3) return handleError(e3);
//         ...
//       });
//     });
//   });
//
// Why it hurts engineering maintainability:
//   - Duplicated `if (err)` boilerplate at every nesting level.
//   - Hard to run steps in parallel or handle timeouts/cancellation cleanly.
//   - Control flow jumps horizontally instead of reading top-to-bottom.

function getOrdersCb(userId, cb) {
  setTimeout(() => cb(null, [{ orderId: 101, userId }]), 10);
}

function getInvoiceCb(orderId, cb) {
  setTimeout(() => cb(null, { orderId, amount: 499 }), 10);
}

async function section4() {
  console.log("\n=== CONCEPT 4: Callback Hell (Pyramid of Doom) ===");

  await new Promise((resolve) => {
    fetchUserCb(1, (err1, user) => {
      if (err1) return resolve();
      getOrdersCb(user.id, (err2, orders) => {
        if (err2) return resolve();
        getInvoiceCb(orders[0].orderId, (err3, invoice) => {
          if (err3) return resolve();
          console.log("Nested callback result:", { user: user.name, invoice });
          resolve();
        });
      });
    });
  });
}

// ============================================================================
// CONCEPT 5: "Releasing Zalgo" (Sync vs Async Callback Inconsistency)
// ============================================================================
// Never write an API that invokes its callback SYNCHRONOUSLY on one code path
// (e.g., cache hit) and ASYNCHRONOUSLY on another path (e.g., cache miss)!
//
// Why? Look at what happens to the caller:
//   let ready = false;
//   readData("k1", () => { console.log(ready); }); // true OR false?!
//   ready = true;
//
// On cache miss -> callback runs later -> `ready` is `true`.
// On cache hit  -> callback runs BEFORE `ready = true` -> `ready` is `false`!
//
// Fix: Guarantee 100% consistent asynchronous delivery using `queueMicrotask()`
// (or return a Promise, whose `.then()` is ALWAYS async).

async function section5() {
  console.log("\n=== CONCEPT 5: Preventing Zalgo with queueMicrotask ===");
  const cache = new Map([["k1", "cached-value"]]);

  function safeRead(key, cb) {
    if (cache.has(key)) {
      // Force async delivery even on cache hit!
      queueMicrotask(() => cb(null, cache.get(key)));
      return;
    }
    setTimeout(() => {
      const value = `fetched-${key}`;
      cache.set(key, value);
      cb(null, value);
    }, 10);
  }

  const trace = [];
  await new Promise((resolve) => {
    safeRead("k1", (_, val) => {
      trace.push(`callback(${val})`);
      resolve();
    });
    trace.push("sync-line-after-call");
  });

  console.log("Consistent trace (sync always before callback):", trace.join(" -> "));
}

// ============================================================================
// CONCEPT 6: Promise Hell vs Flat Chaining, `promisify` & `async/await`
// ============================================================================
// "Promise Hell" happens when developers write Promises the same way they wrote
// callbacks — nesting `.then()` inside `.then()` instead of returning!
//
//   BAD (Promise Hell):
//     fetchUserP(1).then((user) => {
//       getOrdersP(user.id).then((orders) => {
//         getInvoiceP(orders[0].orderId).then((inv) => { ... });
//       });
//     });
//   Notice: inner rejections can escape the outer `.catch()`, and indentation
//   still grows rightward!
//
//   GOOD (Flat Promise Chain):
//     fetchUserP(1)
//       .then((user) => getOrdersP(user.id))       // <-- RETURN the Promise!
//       .then((orders) => getInvoiceP(orders[0].orderId))
//       .catch((err) => ...);                      // <-- ONE unified catch!
//
//   BEST (async/await + promisify):
//     Clean top-to-bottom reading while naturally keeping intermediate variables
//     (`user`, `orders`, `invoice`) in the same block scope!

function promisify(fn) {
  return function (...args) {
    return new Promise((resolve, reject) => {
      fn.call(this, ...args, (err, result) => {
        if (err) return reject(err);
        resolve(result);
      });
    });
  };
}

async function section6() {
  console.log("\n=== CONCEPT 6: Fixing Promise Hell via Flat Chain & async/await ===");
  const fetchUser = promisify(fetchUserCb);
  const getOrders = promisify(getOrdersCb);
  const getInvoice = promisify(getInvoiceCb);

  // 1. Flat Promise Chain
  const flatResult = await fetchUser(1)
    .then((user) => getOrders(user.id))
    .then((orders) => getInvoice(orders[0].orderId))
    .catch((err) => console.error("Unified catch:", err.message));
  console.log("Flat Promise chain result:", flatResult);

  // 2. async/await (keeps `user` and `invoice` in scope effortlessly)
  const user = await fetchUser(1);
  const orders = await getOrders(user.id);
  const invoice = await getInvoice(orders[0].orderId);
  console.log("async/await result:", { user: user.name, invoice });
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Legacy Callback SDK -> Modern Async Service Wrapper:
//   - Preserves `this` context via `promisify`
//   - Guards against double-callback bugs in legacy code
//   - Delivers results consistently asynchronously (no Zalgo)
//
// Comparison Table:
//   +-------------------+------------------+--------------------+-------------+
//   | Pattern           | IoC Fixed?       | Flat Control Flow? | Unified Try |
//   +-------------------+------------------+--------------------+-------------+
//   | Raw Callbacks     | No               | No (Pyramid)       | No          |
//   | Nested .then()    | Yes (Promises)   | No (Promise Hell)  | Fragile     |
//   | Flat .then()      | Yes              | Yes                | Yes (.catch)|
//   | async / await     | Yes              | Yes (top-to-bottom)| Yes (try)   |
//   +-------------------+------------------+--------------------+-------------+

async function section7() {
  console.log("\n=== SECTION 7: Putting Everything Together ===");

  const legacyClient = {
    prefix: "SDK",
    loadProfile(id, cb) {
      setTimeout(() => cb(null, `${this.prefix}:User#${id}`), 10);
    },
  };

  // Bind or invoke as method so `this.prefix` stays intact inside promisify!
  legacyClient.loadProfileAsync = promisify(legacyClient.loadProfile);
  const profile = await legacyClient.loadProfileAsync(99);
  console.log("Promisified method preserving `this`:", profile);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Callback Functions & Higher-Order Functions (See 1.14, 1.15)
//   2. Promises, States & Chaining Internals       (See 2.04)
//   3. Promise Combinators                         (See 2.05)
//   4. Async/Await & Error Handling                (See 2.06)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why can't `try { setTimeout(() => { throw new Error("x"); }, 0); } catch (e) {}`
//     catch the error?
//     -> The `try/catch` frame exits long before the timer callback runs on a
//        later Event Loop turn.
//
// Q2: What is Inversion of Control in callback-based APIs?
//     -> Handing your continuation callback to another function, trusting it not
//        to call it zero times, multiple times, or synchronously.
//
// Q3: What causes "Promise Hell" and what is the 1-word fix?
//     -> Nesting `.then()` inside `.then()` instead of `return`-ing the inner
//        Promise to keep the chain flat.
//
// Q4: What does "releasing Zalgo" mean?
//     -> An API calling a callback synchronously in one branch (cache hit) and
//        asynchronously in another (cache miss), causing unpredictable ordering.
//
// Q5: In `promisify(fn)`, why should we use `fn.call(this, ...args, cb)` instead
//     of `fn(...args, cb)`?
//     -> So object methods (`obj.methodAsync()`) retain their `this` binding!
//
// Q6 (Coding): Write `promisifyMany(fn)` or verify error propagation when
//     a promisified callback passes `cb(new Error("fail"))`.

async function section9() {
  console.log("\n=== SECTION 9: Quiz Verification ===");
  const fetchUser = promisify(fetchUserCb);

  try {
    await fetchUser(0);
  } catch (err) {
    console.log("Q6 Verified error propagation from errback:", err.message);
  }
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
