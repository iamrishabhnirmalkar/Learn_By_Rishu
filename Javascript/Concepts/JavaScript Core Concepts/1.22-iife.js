/**
 * @Topic 1.22 IIFE
 * @Summary Immediately Invoked Function Expressions: syntax variations, scope isolation,
 *          Module Pattern, async IIFE for top-level await alternatives, and ES6 replacements.
 */

// ============================================================================
// Q1 (Conceptual): What is an IIFE and why was it heavily used in JavaScript?
// ============================================================================
// Explanation:
// An IIFE (Immediately Invoked Function Expression) is a function expression
// executed right after it is defined: `(function() { ... })()`.
// Before ES6 (`let`/`const` block scope and ES Modules), JS only had function
// scope, so developers wrapped scripts in an IIFE to:
// 1. Avoid polluting the global namespace.
// 2. Create private variables & closures.
// 3. Execute one-time initialization logic immediately.
console.log("--- Q1: Classic IIFE & Parameter Passing ---");
{
  const version = "1.0";
  (function (v) {
    const privateSecret = "hidden-token";
    console.log(`Initialized module v${v} (secret length: ${privateSecret.length})`);
  })(version);
}

// ============================================================================
// Q2 (Tricky Output): Why are parentheses `(function(){})()` needed, and what are
//                     other valid IIFE syntaxes?
// ============================================================================
// Explanation:
// Starting a line with `function` makes the JS parser treat it as a Function
// Declaration (which cannot be immediately invoked with `()`).
// Any grouping/unary operator (`(...)`, `!`, `+`, `-`, `void`) forces Expression
// mode. Note: Arrow IIFEs MUST use `(() => {})()` (parens around the arrow only,
// NOT `(() => {}())`).
console.log("--- Q2: Alternative IIFE Syntaxes & Arrow IIFE ---");
{
  const a = (function () {
    return "Grouping parens ()()";
  })();

  const b = (function () {
    return "Parens inside ()";
  }());

  const c = (() => "Arrow IIFE")();

  void (function () {
    console.log("void IIFE executed");
  })();

  console.log({ a, b, c });
}

// ============================================================================
// Q3 (Tricky Output): Semicolon / ASI Trap Before an IIFE!
// ============================================================================
// Explanation:
// If the previous statement omits a semicolon and you start the next line with `(`,
// JS parses it as calling the previous line as a function!
// e.g., `const x = 5 \n (function(){})()` -> `5(...)` -> TypeError: 5 is not a function!
// That's why legacy libraries often prefixed IIFEs with a leading `;(function(){})()`.
console.log("--- Q3: ASI / Missing Semicolon Trap Before IIFE ---");
{
  try {
    new Function("const x = 5\n(function(){})()");
    const runner = new Function("const x = 5\n(function(){})()");
    runner();
  } catch (err) {
    console.log("Missing semicolon before IIFE:", err.name, "-", err.message);
  }

  // Safe with leading semicolon:
  const safe = 5
  ;(function () {
    console.log("Leading semicolon prevented ASI bug! safe =", safe);
  })();
}

// ============================================================================
// Q4 (Practical Coding): The Revealing Module Pattern via IIFE
// ============================================================================
// Explanation:
// Returning an object of public methods from an IIFE creates a singleton module
// with truly private state and helper functions.
console.log("--- Q4: Revealing Module Pattern Using IIFE ---");
{
  const AuthModule = (function () {
    let currentUser = null; // Private
    const logEvent = (msg) => `[Auth] ${msg}`; // Private helper

    function login(username) {
      currentUser = username;
      return logEvent(`${username} logged in`);
    }

    function logout() {
      const prev = currentUser;
      currentUser = null;
      return logEvent(`${prev} logged out`);
    }

    function getUser() {
      return currentUser;
    }

    return { login, logout, getUser };
  })();

  console.log(AuthModule.login("rishu"));
  console.log("Current user:", AuthModule.getUser());
  console.log(AuthModule.logout());
  console.log("Private helper exposed?:", AuthModule.logEvent); // undefined
}

// ============================================================================
// Q5 (Practical Coding): Modern Use Cases for IIFEs (Async IIFE & Complex `const` Init)
// ============================================================================
// Explanation:
// Even with ES6 modules and block scope, IIFEs are still useful today for:
// 1. Async IIFE `(async () => { ... })()` in CommonJS / non-top-level-await contexts.
// 2. Computing a `const` value cleanly with multiple steps/switch without leaking
//    temporary variables into the surrounding scope.
console.log("--- Q5: Modern IIFE Use Cases (Clean const Initialization & Async IIFE) ---");
{
  const env = "staging";
  const apiEndpoint = (() => {
    switch (env) {
      case "prod":
        return "https://api.example.com";
      case "staging":
        return "https://staging-api.example.com";
      default:
        return "http://localhost:3000";
    }
  })();

  console.log("Computed const via IIFE:", apiEndpoint);

  // Synchronous-resolving Async IIFE demonstration
  (async () => {
    const data = await Promise.resolve("Async IIFE resolved cleanly");
    console.log(data);
  })();
}
