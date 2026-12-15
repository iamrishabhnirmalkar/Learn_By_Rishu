/**
 * @Topic 1.9 Lexical Scope
 * @Summary Static (lexical) scoping vs dynamic scoping, compile-time scope binding,
 *          and how returned functions retain their authoring-time environment.
 */

// ============================================================================
// Q1 (Conceptual): What is Lexical Scope (Static Scope)?
// ============================================================================
// Explanation:
// Lexical scope means a function's variable access is determined by WHERE the
// function is DEFINED in the source code (lexing/parse time), NOT by where it
// is CALLED at runtime (which would be dynamic scoping, like Bash or `this`).
console.log("--- Q1: Lexical (Static) vs Dynamic Scope ---");
{
  const x = "global/outer";

  function printX() {
    // Looks up `x` in its lexical parent (where printX was defined)
    console.log("printX sees x =", x);
  }

  function caller() {
    const x = "caller-local";
    printX(); // Still logs "global/outer", NOT "caller-local"!
  }

  caller();
}

// ============================================================================
// Q2 (Tricky Output): Returning a Function Across Scopes
// ============================================================================
// Explanation:
// Even when a function is returned and invoked inside another function that has
// same-named variables, it always resolves free variables against its definition site.
console.log("--- Q2: Lexical Scope When Returning Functions ---");
{
  const value = 10;

  function makeReader() {
    const value = 20;
    return function read() {
      return value;
    };
  }

  function runWithShadow(fn) {
    const value = 999;
    return fn();
  }

  const reader = makeReader();
  console.log("runWithShadow(reader):", runWithShadow(reader)); // 20 (NOT 999, NOT 10)
}

// ============================================================================
// Q3 (Tricky Output): Lexical Scope + `new Function()` Exception
// ============================================================================
// Explanation:
// Unlike normal functions and arrow functions, functions created dynamically via
// `new Function(...)` ALWAYS have their lexical parent set to the Global Scope,
// NOT the enclosing local function scope!
console.log("--- Q3: new Function() Lexical Scope Exception ---");
{
  function createDynamic() {
    const secret = "local-secret";
    const normalFn = () => typeof secret;
    const dynamicFn = new Function("return typeof secret;");

    console.log("normalFn sees secret:", normalFn()); // "string"
    console.log("new Function sees secret:", dynamicFn()); // "undefined"
  }

  createDynamic();
}

// ============================================================================
// Q4 (Tricky Output): Lexical `this` vs Dynamic `this` Contrast
// ============================================================================
// Explanation:
// Normal variables in JS are lexically scoped, while `this` in regular functions
// is dynamically bound at call time. Arrow functions make `this` lexical too!
console.log("--- Q4: Lexical Variables vs Dynamic/Lexical `this` ---");
{
  const obj = {
    name: "LexicalObj",
    regular() {
      const innerRegular = function () {
        return this?.name ?? "no-this";
      };
      const innerArrow = () => this.name;
      return { regular: innerRegular(), arrow: innerArrow() };
    },
  };

  console.log("Inner `this` comparison:", obj.regular());
  // { regular: 'no-this', arrow: 'LexicalObj' }
}

// ============================================================================
// Q5 (Practical Coding): Configurable Prefix Logger Using Lexical Scope
// ============================================================================
// Explanation:
// Lexical scoping enables factory functions that pre-bind configuration cleanly
// without passing context parameters everywhere.
console.log("--- Q5: Practical Lexical Logger Factory ---");
{
  function createLogger(serviceName) {
    const prefix = `[${serviceName.toUpperCase()}]`;
    return function log(level, message) {
      return `${prefix} (${level}): ${message}`;
    };
  }

  const authLog = createLogger("auth");
  const dbLog = createLogger("db");
  console.log(authLog("INFO", "User signed in"));
  console.log(dbLog("WARN", "Slow query detected"));
}
