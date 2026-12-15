/**
 * ============================================================================
 * 1.13 Closures — Complete Deep Explanation
 * ============================================================================
 *
 * Closures are one of JavaScript's most powerful superpowers — enabling private
 * state, function factories, memoization, currying, React hooks, and module
 * encapsulation. Let's demystify how closures actually work in memory.
 *
 * We will break this topic into 7 core concepts:
 *   1. What a Closure Is (Function + Retained Lexical Environment)
 *   2. Under the Hood: Live Reference vs Static Snapshot
 *   3. Shared Lexical Environment Across Multiple Inner Functions
 *   4. Loop Capture Traps (`var` vs `let` vs IIFE)
 *   5. The Stale Closure Trap (Common in React & Event Handlers)
 *   6. Real-World Closure Patterns: `once(fn)` and `memoize(fn)`
 *   7. Memory Considerations & Garbage Collection in V8
 *
 * Followed by:
 *   8. Putting Everything Together
 *   9. Connected Concepts — What to Study Next
 *  10. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.13-closures.js
 */

// ============================================================================
// CONCEPT 1: What a Closure Is
// ============================================================================
// Definition:
//   A **closure** is formed when a function remembers and continues to access
//   variables from its outer lexical scope even AFTER the outer function has
//   finished executing and its Call Stack frame has been popped!
//
// Execution Lifecycle Diagram:
//   1. `const counter1 = outer();`
//      - `outer()` runs -> creates Lexical Environment `{ count: 0 }`.
//      - `inner` is created with `inner.[[Environment]]` pointing to `{ count: 0 }`.
//      - `outer()` returns `inner` -> `outer()`'s Call Stack frame pops!
//      - Normally `{ count: 0 }` would be garbage-collected, BUT `counter1`
//        still holds `[[Environment]]` -> `{ count: 0 }` stays alive on the Heap!
//   2. Calling `outer()` a SECOND time (`const counter2 = outer();`) creates a
//      brand-new, completely independent `{ count: 0 }` environment!

console.log("=== CONCEPT 1: Independent Closure Environments ===");
{
  function outer() {
    let count = 0; // Lives on Heap as long as `inner` stays reachable
    return function inner() {
      count += 1;
      return count;
    };
  }

  const counter1 = outer();
  const counter2 = outer();

  console.log("counter1:", counter1(), counter1(), counter1()); // 1, 2, 3
  console.log("counter2:", counter2()); // 1 (independent!)
}

// ============================================================================
// CONCEPT 2: Live Reference vs Static Snapshot
// ============================================================================
// Critical Mental Model:
//   A closure does NOT copy the *value* of `count` at creation time — it holds
//   a **LIVE REFERENCE** (pointer) to the variable binding itself!
//   If `count` changes later, the closure observes the updated value; and if the
//   closure reassigns `count`, other code sharing that scope sees the change!

console.log("\n=== CONCEPT 2: Live Reference Proof ===");
{
  function createBox() {
    let secret = "initial";
    const read = () => secret;
    secret = "updated-before-return"; // Closure sees this live update!
    return read;
  }

  const readSecret = createBox();
  console.log("Live binding seen by closure:", readSecret()); // "updated-before-return"
}

// ============================================================================
// CONCEPT 3: Multiple Closures Sharing One Lexical Environment
// ============================================================================
// When an outer function returns multiple inner functions (e.g., an object of
// methods), ALL of those inner functions share the EXACT SAME outer Lexical
// Environment! That gives us true private state (impossible to tamper with
// directly from outside).

console.log("\n=== CONCEPT 3: Shared Closure Environment & Privacy ===");
{
  function createCounter(initialValue = 0) {
    let value = initialValue; // Private! Cannot be accessed as `c.value` directly

    return {
      increment: () => ++value,
      decrement: () => --value,
      reset: () => {
        value = initialValue;
        return value;
      },
      get: () => value,
    };
  }

  const counter = createCounter(5);
  counter.increment();
  counter.increment();
  counter.decrement();
  console.log("Current counter value:", counter.get()); // 6
  console.log("Direct property check:", counter.value); // undefined (private!)
}

// ============================================================================
// CONCEPT 4: Loop Capture Traps (`var` vs `let` vs IIFE)
// ============================================================================
// Remember: closures capture the *binding*, not a snapshot of a number!
//   - With `for (var i = 0; i < 3; i++)`: ONE shared `i` binding -> all closures
//     read `3` when invoked later.
//   - With `for (let i = 0; i < 3; i++)`: JS creates a fresh `i` binding per
//     iteration -> each closure captures its own `0`, `1`, `2`.

console.log("\n=== CONCEPT 4: Loop Closure Capture ===");
{
  const buggy = [];
  for (var i = 0; i < 3; i++) {
    buggy.push(() => i);
  }
  console.log("Shared var closure :", buggy.map((fn) => fn())); // [3, 3, 3]

  const fixed = [];
  for (let j = 0; j < 3; j++) {
    fixed.push(() => j);
  }
  console.log("Per-iter let closure:", fixed.map((fn) => fn())); // [0, 1, 2]
}

// ============================================================================
// CONCEPT 5: The Stale Closure Trap
// ============================================================================
// Why do developers talk about "stale closures" (especially in React hooks)?
// A stale closure happens when you compute/copy a derived primitive snapshot
// (like `const msg = "Count is " + count`) ONCE inside a scope, and a closure
// reads `msg` instead of reading the live `count` (or when a callback closes
// over an old render's `count` binding instead of the latest render's).

console.log("\n=== CONCEPT 5: Stale Closure Trap vs Fresh Read ===");
{
  function createNotifier() {
    let count = 0;
    const staleMessage = `Count is ${count}`; // Snapshot string created ONCE!

    return {
      increment: () => {
        count += 1;
      },
      logStale: () => staleMessage, // Always "Count is 0"!
      logFresh: () => `Count is ${count}`, // Reads live `count` binding!
    };
  }

  const notifier = createNotifier();
  notifier.increment();
  notifier.increment();
  console.log("Stale closure:", notifier.logStale()); // "Count is 0"
  console.log("Fresh lookup :", notifier.logFresh()); // "Count is 2"
}

// ============================================================================
// CONCEPT 6: Real-World Patterns — `once(fn)` and `memoize(fn)`
// ============================================================================
// 6.1 `once(fn)`: Ensures an initialization or payment handler executes AT MOST
//     once and returns the cached result on subsequent calls.
// 6.2 `memoize(fn)`: Caches pure function outputs privately inside a `Map`
//     stored in a closure.

console.log("\n=== CONCEPT 6: `once(fn)` and `memoize(fn)` ===");
{
  function once(fn) {
    let called = false;
    let result;
    return function (...args) {
      if (!called) {
        called = true;
        result = fn.apply(this, args);
      }
      return result;
    };
  }

  let runCount = 0;
  const connectDB = once((dbUrl) => {
    runCount += 1;
    return `Connected to ${dbUrl}`;
  });
  console.log(connectDB("postgres://prod"));
  console.log(connectDB("postgres://staging")); // Ignored!
  console.log("Actual DB connections opened:", runCount); // 1

  function memoize(fn) {
    const cache = new Map();
    return function (...args) {
      const key = JSON.stringify(args);
      if (cache.has(key)) {
        return { value: cache.get(key), cached: true };
      }
      const value = fn.apply(this, args);
      cache.set(key, value);
      return { value, cached: false };
    };
  }

  const square = memoize((n) => n * n);
  console.log("square(9) 1st:", square(9));
  console.log("square(9) 2nd:", square(9));
}

// ============================================================================
// CONCEPT 7: Memory Considerations & Garbage Collection
// ============================================================================
// Modern V8 optimizes closures via "context allocation": it ONLY places outer
// variables into the Heap closure context if an inner function actually
// references them (unless `eval()` is used, which forces retaining everything!).
//
// Still, if an active closure keeps a reference to a huge array/buffer or
// detached DOM node, GC CANNOT free it while the closure remains alive.
// Fix: Extract only the small fields you need, or set `hugePayload = null`.

console.log("\n=== CONCEPT 7: Memory-Safe Closures ===");
{
  function createIdReader(hugePayload) {
    const extractedId = hugePayload.id;
    hugePayload = null; // Allow GC to reclaim the large buffer immediately
    return () => extractedId;
  }

  const getId = createIdReader({ id: "USR-42", buffer: new Array(1000).fill("data") });
  console.log("Safe extracted ID:", getId());
}

// ============================================================================
// SECTION 8: Putting Everything Together
// ============================================================================
// Let's build an encapsulated Bank Account with transaction history and a
// one-time welcome bonus using closures:
//   - `balance` and `transactions` are completely private (unreachable externally)
//   - Multiple methods (`deposit`, `withdraw`, `getStatement`) share ONE scope
//   - `claimWelcomeBonus` uses `once`-style state inside the same closure
//
// Concept Map:
//   +-------------------------------+----------------------------------------+
//   | Code Element                  | Closure Principle Applied              |
//   +-------------------------------+----------------------------------------+
//   | `let balance`, `transactions` | Private encapsulated Heap state        |
//   | Returned methods object       | Shared Lexical Environment             |
//   | `let bonusClaimed = false`    | `once` guard via closed-over boolean   |
//   +-------------------------------+----------------------------------------+

console.log("\n=== SECTION 8: Putting Everything Together ===");
{
  function createBankAccount(owner, initialBalance = 0) {
    let balance = initialBalance;
    let bonusClaimed = false;
    const transactions = [{ type: "OPEN", amount: initialBalance }];

    return {
      deposit(amount) {
        if (amount <= 0) throw new Error("Deposit must be positive");
        balance += amount;
        transactions.push({ type: "DEPOSIT", amount });
        return balance;
      },
      withdraw(amount) {
        if (amount <= 0 || amount > balance) return { ok: false, balance };
        balance -= amount;
        transactions.push({ type: "WITHDRAW", amount });
        return { ok: true, balance };
      },
      claimWelcomeBonus() {
        if (bonusClaimed) return "Bonus already claimed";
        bonusClaimed = true;
        balance += 100;
        transactions.push({ type: "BONUS", amount: 100 });
        return `Bonus credited! Balance: ${balance}`;
      },
      getStatement: () => ({ owner, balance, transactions: [...transactions] }),
    };
  }

  const acct = createBankAccount("Rishu", 500);
  acct.deposit(200);
  console.log(acct.claimWelcomeBonus());
  console.log(acct.claimWelcomeBonus());
  console.log("Withdraw 150:", acct.withdraw(150));
  console.log("Statement:", acct.getStatement());
}

// ============================================================================
// SECTION 9: Connected Concepts — What to Study Next
// ============================================================================
//   1. var, let, and const             (See 1.02-var-let-and-const.js)
//   2. Lexical Scope                   (See 1.09-lexical-scope.js)
//   3. Scope Chain                     (See 1.10-scope-chain.js)
//   4. Higher-Order Functions          (See 1.15-higher-order-functions.js)
//   5. IIFE & Module Pattern           (See 1.22-iife.js)
//   6. Currying                        (See 1.24-currying.js)

// ============================================================================
// SECTION 10: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Does a closure capture a snapshot of a primitive variable's value, or a
//     live reference to the variable binding?
//     -> A live reference to the variable binding!
//
// Q2: Predict the output:
//       function make() {
//         let x = 1;
//         return [() => ++x, () => x * 10];
//       }
//       const [inc, mul] = make();
//       inc();
//       console.log(mul());
//     -> `20` (both functions share the same `x` binding).
//
// Q3: Why does `eval()` inside an outer function degrade closure memory optimization?
//     -> Because the engine cannot statically prove which outer variables `eval`
//        might reference, it may retain the entire outer scope instead of pruning.
//
// Q4: What happens if you call `createCounter()` twice (`c1` and `c2`)?
//     -> Each call allocates a separate Lexical Environment, so `c1` and `c2`
//        have independent private states.
//
// Q5: Practical Coding — Build `createIdGenerator(prefix)` that returns sequential
//     IDs (`"USR-1"`, `"USR-2"`, ...) using a closure.

console.log("\n=== SECTION 10: Quiz Verification ===");
{
  // Q2 verification
  function make() {
    let x = 1;
    return [() => ++x, () => x * 10];
  }
  const [inc, mul] = make();
  inc();
  console.log("Q2 shared closure output:", mul()); // 20

  // Q5 practical coding
  function createIdGenerator(prefix) {
    let seq = 0;
    return () => `${prefix}-${++seq}`;
  }
  const nextUserId = createIdGenerator("USR");
  console.log("Q5 IDs:", nextUserId(), nextUserId(), nextUserId());
}
