/**
 * @Topic 1.10 Scope Chain
 * @Summary Identifier resolution along nested Lexical Environments, variable shadowing,
 *          ReferenceError termination, and performance/lookup implications.
 */

// ============================================================================
// Q1 (Conceptual): What is the Scope Chain and how does JS resolve variables?
// ============================================================================
// Explanation:
// Every Execution Context has a Lexical Environment consisting of:
// 1. Environment Record (its own local bindings)
// 2. Outer Environment Reference (pointer to its lexical parent's environment)
// When JS resolves an identifier, it checks the current Environment Record first.
// If not found, it walks up the Outer references until reaching the Global
// Environment. If still not found, reading throws a `ReferenceError`.
console.log("--- Q1: Walking Up the Scope Chain ---");
{
  const level0 = "Global-ish";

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
// Q2 (Tricky Output): Variable Shadowing Stops Scope Chain Lookup
// ============================================================================
// Explanation:
// The scope chain stops at the FIRST matching binding it finds. Inner variables
// with the same name shadow outer ones without modifying them.
console.log("--- Q2: Shadowing & Isolation Along the Scope Chain ---");
{
  let count = 1;

  function outer() {
    let count = 10;
    function inner() {
      let count = 100;
      count += 5; // Modifies inner's `count` only
      return count;
    }
    const innerResult = inner();
    return { innerResult, outerCount: count };
  }

  console.log("Shadowing results:", outer(), "| top count:", count);
  // { innerResult: 105, outerCount: 10 } | top count: 1
}

// ============================================================================
// Q3 (Tricky Output): Mutating an Outer Variable vs Declaring a Local One
// ============================================================================
// Explanation:
// If an inner function assigns `x = 50` WITHOUT `let/const/var`, JS walks up
// the scope chain and mutates the nearest `x` binding (or throws ReferenceError
// in strict mode if none exists anywhere).
console.log("--- Q3: Reassignment Up the Scope Chain ---");
{
  let shared = 1;

  function mutateChain() {
    function deeper() {
      shared = 50; // Finds `shared` two levels up and mutates it
    }
    deeper();
  }

  mutateChain();
  console.log("shared after deeper mutation:", shared); // 50
}

// ============================================================================
// Q4 (Tricky Output): Sibling Functions Do NOT Share Each Other's Scope
// ============================================================================
// Explanation:
// The scope chain is strictly hierarchical (child -> parent -> grandparent).
// Sibling functions defined in the same parent share the parent's scope, NOT
// each other's local variables.
console.log("--- Q4: Sibling Scopes Are Isolated ---");
{
  function parent() {
    const sharedByParent = "parent-val";

    function siblingA() {
      const secretA = "only-in-A";
      return `${sharedByParent} + ${secretA}`;
    }

    function siblingB() {
      try {
        // secretA is NOT in siblingB's scope chain!
        return eval("secretA");
      } catch (err) {
        return `siblingB cannot see secretA (${err.name}), only ${sharedByParent}`;
      }
    }

    return { a: siblingA(), b: siblingB() };
  }

  console.log(parent());
}

// ============================================================================
// Q5 (Tricky Output): Named Function Expression Self-Reference in Scope Chain
// ============================================================================
// Explanation:
// In `const fn = function myName() {}`, `myName` is placed in a tiny intermediate
// scope ONLY visible inside `myName` itself — useful for safe recursion even if
// the outer variable `fn` is reassigned!
console.log("--- Q5: Named Function Expression Internal Scope ---");
{
  let factorial = function fact(n) {
    return n <= 1 ? 1 : n * fact(n - 1);
  };

  const alias = factorial;
  factorial = null; // Outer binding overwritten

  console.log("alias(5) still works via NFE scope:", alias(5)); // 120
  console.log("typeof fact outside:", typeof fact); // "undefined"
}

// ============================================================================
// Q6 (Practical Coding): Nested Configuration Override Lookup
// ============================================================================
// Explanation:
// Modeling a scope-chain style lookup across layered config objects (component ->
// environment -> defaults) using prototype chains or ordered lookup.
console.log("--- Q6: Practical Layered Config Lookup (Scope Chain Analogy) ---");
{
  function createLayeredConfig(...layers) {
    return function get(key) {
      for (const layer of layers) {
        if (Object.prototype.hasOwnProperty.call(layer, key)) {
          return layer[key];
        }
      }
      return undefined;
    };
  }

  const defaults = { timeout: 3000, retries: 2, env: "dev" };
  const envConfig = { env: "prod", retries: 5 };
  const requestOverride = { timeout: 500 };

  const getConfig = createLayeredConfig(requestOverride, envConfig, defaults);
  console.log({
    timeout: getConfig("timeout"), // 500 (from requestOverride)
    retries: getConfig("retries"), // 5 (from envConfig)
    env: getConfig("env"), // "prod"
    missing: getConfig("debug"), // undefined
  });
}
