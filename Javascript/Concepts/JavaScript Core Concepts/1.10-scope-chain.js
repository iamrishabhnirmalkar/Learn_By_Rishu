/**
 * ============================================================================
 * 1.10 Scope Chain — Complete Deep Explanation
 * ============================================================================
 *
 * When JavaScript encounters an identifier like `userName` or `total`, how
 * does the engine locate its value? It walks the **Scope Chain** — a linked
 * list of Lexical Environments created by nested scopes.
 *
 * We will break this topic into 6 core concepts:
 *   1. Anatomy of a Lexical Environment (Environment Record + Outer Reference)
 *   2. Walking Up the Scope Chain (Lookup Algorithm & `ReferenceError`)
 *   3. Variable Shadowing (First-Match Stops Lookup)
 *   4. Mutating Up the Chain vs Declaring Locally (`x = 50` vs `let x = 50`)
 *   5. Sibling Scope Isolation & Named Function Expression (`NFE`) Scope
 *   6. Scope Chain Depth, Performance & Layered Config Analogy
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.10-scope-chain.js
 */

// ============================================================================
// CONCEPT 1: Anatomy of a Lexical Environment
// ============================================================================
// Every active block, function, or module/global script has an internal
// **Lexical Environment** object containing two parts:
//   1. **Environment Record**: A dictionary storing all local bindings
//      (`let`, `const`, `var`, parameters, function declarations) in that scope.
//   2. **Outer Environment Reference (`[[OuterEnv]]`)**: A pointer to the
//      parent Lexical Environment (null for the Global Environment).
//
// Linked-List Diagram:
//   [ level3 Env ]          [ level2 Env ]          [ level1 Env ]          [ Global ]
//   | l3: "L3"   |          | l2: "L2"   |          | l1: "L1"   |          | ...      |
//   | outer: ----+--------->| outer: ----+--------->| outer: ----+--------->| outer:   |
//   +------------+          +------------+          +------------+          | null     |
//                                                                           +----------+

console.log("=== CONCEPT 1: Multi-Level Scope Chain Lookup ===");
{
  const level0 = "Root";

  function level1() {
    const l1 = "Level 1";
    function level2() {
      const l2 = "Level 2";
      function level3() {
        const l3 = "Level 3";
        return `${level0} -> ${l1} -> ${l2} -> ${l3}`;
      }
      return level3();
    }
    return level2();
  }

  console.log("Resolved chain:", level1());
}

// ============================================================================
// CONCEPT 2: Walking Up the Scope Chain (Resolution Algorithm)
// ============================================================================
// Step-by-Step Identifier Resolution for `x`:
//   1. Look for `x` in the CURRENT Environment Record.
//   2. Found? Stop immediately and use it!
//      (If `x` is found in the current scope but uninitialized in TDZ -> throw
//      `ReferenceError` immediately; do NOT walk further up!)
//   3. Not found? Follow `[[OuterEnv]]` to the parent Environment Record.
//   4. Repeat until the Global Environment (`[[OuterEnv]] === null`).
//   5. Still not found anywhere?
//      - Reading `x`: throws `ReferenceError: x is not defined`.
//      - Writing `x = 1` in strict mode: throws `ReferenceError`.
//      - Writing `x = 1` in sloppy mode: creates an accidental global property!

console.log("\n=== CONCEPT 2: Missing Identifier Terminates with ReferenceError ===");
{
  function outer() {
    const known = "found";
    function inner() {
      console.log("Found in parent:", known);
      try {
        console.log(eval("completelyMissing"));
      } catch (err) {
        console.log("Reached Global with no match:", err.name, "-", err.message);
      }
    }
    inner();
  }
  outer();
}

// ============================================================================
// CONCEPT 3: Variable Shadowing (First-Match Stops Lookup)
// ============================================================================
// Because lookup stops at the FIRST Environment Record containing the name,
// an inner declaration with the same name **shadows** (hides) outer bindings
// without modifying them.
//
// Important Rule:
//   Once shadowed, the inner scope has NO direct syntax to access the outer
//   `count` (unless the outer scope was `globalThis` and you read `globalThis.count`).

console.log("\n=== CONCEPT 3: Variable Shadowing & Isolation ===");
{
  let count = 1;

  function outer() {
    let count = 10;
    function inner() {
      let count = 100; // Stops lookup right here!
      count += 5; // Updates ONLY `inner`'s `count`
      return count;
    }
    const innerRes = inner();
    return { innerRes, outerCount: count };
  }

  console.log("Shadowing result:", outer(), "| top count:", count);
  // { innerRes: 105, outerCount: 10 } | top count: 1
}

// ============================================================================
// CONCEPT 4: Mutating Up the Chain vs Declaring Locally
// ============================================================================
// Compare:
//   - `let shared = 50;` inside `deeper()` -> creates a NEW local binding (shadows).
//   - `shared = 50;` (no keyword!) inside `deeper()` -> walks UP the scope chain
//     to find the nearest existing `shared` binding and mutates it in place!

console.log("\n=== CONCEPT 4: Reassigning Up the Scope Chain ===");
{
  let shared = 1;

  function mutateUpChain() {
    function deeper() {
      shared = 50; // No `let`/`const`: walks up two levels and mutates `shared`!
    }
    deeper();
  }

  mutateUpChain();
  console.log("shared after deeper mutation:", shared); // 50
}

// ============================================================================
// CONCEPT 5: Sibling Isolation & Named Function Expression (NFE) Scope
// ============================================================================
// 5.1 Siblings Are Isolated:
//   The scope chain only points UPWARD (child -> parent -> grandparent).
//   Two sibling functions inside `parent()` share `parent`'s variables, NEVER
//   each other's locals!
//
// 5.2 Named Function Expression (`const fn = function fact(n) {}`):
//   JS inserts a tiny, read-only intermediate Lexical Environment between `fact`
//   and its outer scope containing ONLY `fact`!
//   That way:
//     - Inside `fact`, calling `fact(n - 1)` always works even if outer `fn` is
//       reassigned to `null`!
//     - Outside the function, `fact` is NOT visible in the outer scope!

console.log("\n=== CONCEPT 5: Sibling Isolation & NFE Scope ===");
{
  function parent() {
    const shared = "from-parent";

    function siblingA() {
      const secretA = "A-only";
      return `${shared} + ${secretA}`;
    }

    function siblingB() {
      try {
        return eval("secretA");
      } catch (err) {
        return `siblingB blocked (${err.name}), can still read: ${shared}`;
      }
    }

    return { a: siblingA(), b: siblingB() };
  }
  console.log("Siblings:", parent());

  let factorial = function fact(n) {
    return n <= 1 ? 1 : n * fact(n - 1);
  };
  const safeCopy = factorial;
  factorial = null; // Outer reference cleared!
  console.log("NFE safeCopy(5):", safeCopy(5)); // 120
  console.log("typeof fact outside:", typeof fact); // "undefined"
}

// ============================================================================
// CONCEPT 6: Lookup Cost & Practical Analogy
// ============================================================================
// Modern V8 resolves lexical slot indices at compile/bytecode time (context slot
// offsets), so deeply nested scopes don't literally do slow string hash lookups
// on every call — except when `eval()` or `with` defeats static analysis!
// Still, keeping scopes shallow improves readability and avoids subtle shadowing.

console.log("\n=== CONCEPT 6: Scope Chain Analogy (Layered Config Lookup) ===");
{
  function createLayeredConfig(...layers) {
    return function get(key) {
      for (const layer of layers) {
        if (Object.prototype.hasOwnProperty.call(layer, key)) {
          return layer[key]; // First-match wins (just like scope chain!)
        }
      }
      return undefined;
    };
  }

  const defaults = { timeout: 3000, retries: 2, env: "dev" };
  const envConfig = { env: "prod", retries: 5 };
  const requestOverride = { timeout: 500 };

  const getConfig = createLayeredConfig(requestOverride, envConfig, defaults);
  console.log("timeout (request):", getConfig("timeout")); // 500
  console.log("retries (env)    :", getConfig("retries")); // 5
  console.log("env (env)        :", getConfig("env")); // "prod"
  console.log("debug (missing)  :", getConfig("debug")); // undefined
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's combine lexical environments, shadowing, shared parent mutation, and
// NFE safe recursion in a single mini Task Pipeline Tracer:
//
// Concept Map:
//   +----------------------------------+--------------------------------------+
//   | Code Element                     | Scope Chain Concept                  |
//   +----------------------------------+--------------------------------------+
//   | `traceLog` in `createPipeline`   | Mutated up the chain by inner steps  |
//   | `const stepName` per inner block | Shadows safely without leaks         |
//   | `function runStep(n)` NFE        | Self-references reliably via NFE     |
//   +----------------------------------+--------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function createPipeline(pipelineName) {
    const traceLog = [];

    const execute = function runStep(remainingSteps, stepName = "default") {
      if (remainingSteps <= 0) return traceLog;
      {
        const stepLabel = `${pipelineName}#${remainingSteps}:${stepName}`;
        traceLog.push(stepLabel); // Walks up 1 level to `traceLog`
      }
      return runStep(remainingSteps - 1, "next");
    };

    return execute;
  }

  const runAuth = createPipeline("AUTH");
  console.log("Pipeline trace:", runAuth(3, "init"));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Scope: Global, Function, Block  (See 1.08-scope-global-function-block.js)
//   2. Lexical Scope                   (See 1.09-lexical-scope.js)
//   3. Closures                        (See 1.13-closures.js)
//   4. Recursion (and NFE safety)      (See 1.23-recursion.js)
//   5. Prototype Chain (Sibling lookup)(See 1.38-prototype.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What two components make up a Lexical Environment?
//     -> An Environment Record (local bindings) and an Outer Environment Reference.
//
// Q2: If an inner block has `let x = 2`, and code before that line tries to read
//     `x`, will JS walk up the scope chain to an outer `let x = 1`?
//     -> NO! Lookup stops at the current scope's `x` (which is in TDZ) and throws
//        `ReferenceError`.
//
// Q3: Can two sibling functions inside `outer()` read each other's `let` variables?
//     -> No; scope chains go child -> parent, never sideways between siblings.
//
// Q4: What happens if you assign `y = 10` inside a function without `let`/`const`/`var`
//     when `y` exists in an outer function?
//     -> It walks up the scope chain and mutates the outer `y`.
//
// Q5: Write a safe recursive `countdown(n)` using a Named Function Expression
//     and prove it keeps working even if the outer variable is overwritten.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  // Q2 verification
  let x = 1;
  {
    try {
      console.log(x);
    } catch (err) {
      console.log("Q2 stops at inner TDZ:", err.name);
    }
    let x = 2;
    void x;
  }

  // Q5 verification
  let countdown = function tick(n, acc = []) {
    if (n <= 0) return acc;
    acc.push(n);
    return tick(n - 1, acc);
  };
  const runner = countdown;
  countdown = () => "overwritten";
  console.log("Q5 NFE countdown:", runner(4)); // [4, 3, 2, 1]
}
