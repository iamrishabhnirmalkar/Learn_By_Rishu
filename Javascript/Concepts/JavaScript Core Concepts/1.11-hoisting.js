/**
 * @Topic 1.11 Hoisting
 * @Summary Creation Phase vs Execution Phase, hoisting behavior of `var`,
 *          `function` declarations, `function` expressions, `let`/`const`, and `class`.
 */

// ============================================================================
// Q1 (Conceptual): What is Hoisting and how does the JS Engine actually do it?
// ============================================================================
// Explanation:
// JavaScript does NOT physically move code to the top of the file. Instead,
// every Execution Context runs in two phases:
// 1. Creation (Memory) Phase: Scans declarations and allocates bindings:
//    - Function declarations: allocated & fully initialized with the function body.
//    - `var`: allocated & initialized to `undefined`.
//    - `let` / `const` / `class`: allocated, left UNINITIALIZED (TDZ).
// 2. Execution Phase: Runs code line-by-line and performs assignments.
console.log("--- Q1: Function Declaration vs Function Expression Hoisting ---");
{
  console.log("Calling declaredFn before definition:", declaredFn()); // Works!

  function declaredFn() {
    return "Function declaration is fully hoisted";
  }

  console.log("var exprFn before assignment:", exprFn); // undefined
  try {
    exprFn(); // TypeError: exprFn is not a function
  } catch (err) {
    console.log("Calling hoisted var expression:", err.name, "-", err.message);
  }

  var exprFn = function () {
    return "Function expression";
  };
}

// ============================================================================
// Q2 (Tricky Output): Variable Assignment vs Function Declaration Precedence
// ============================================================================
// Explanation:
// During Creation Phase, function declarations take precedence over `var`
// declarations of the same name. During Execution Phase, a `var a = 10`
// assignment overwrites `a`!
console.log("--- Q2: var vs function Same-Name Hoisting Puzzle ---");
{
  function puzzle() {
    console.log("1. typeof foo:", typeof foo); // "function" (fn decl wins creation)
    var foo = "string value";
    console.log("2. typeof foo:", typeof foo); // "string" (assignment overwrote it)

    function foo() {
      return "I am foo";
    }
    console.log("3. typeof foo:", typeof foo); // still "string"!
  }
  puzzle();
}

// ============================================================================
// Q3 (Tricky Output): Multiple Function Declarations with the Same Name
// ============================================================================
// Explanation:
// When two function declarations share the same name in the same scope, the
// later declaration overwrites the earlier one during Creation Phase.
console.log("--- Q3: Duplicate Function Declarations ---");
{
  function testOrder() {
    return greet();
    function greet() {
      return "First";
    }
    function greet() {
      return "Second";
    }
  }
  console.log("Result:", testOrder()); // "Second"
}

// ============================================================================
// Q4 (Tricky Output): Class Hoisting — Are Classes Hoisted?
// ============================================================================
// Explanation:
// Yes, `class` declarations are hoisted (like `let`), NOT initialized — so
// instantiating or referencing a `class` before its declaration throws ReferenceError.
console.log("--- Q4: Class Hoisting & TDZ ---");
{
  try {
    new User("Rishu");
  } catch (err) {
    console.log("Using class before declaration:", err.name, "-", err.message);
  }

  class User {
    constructor(name) {
      this.name = name;
    }
  }

  console.log("After class declaration:", new User("Rishu").name);
}

// ============================================================================
// Q5 (Tricky Output): Function Parameters + Inner `var` Hoisting Puzzle
// ============================================================================
// Explanation:
// A `var` declaration inside a function with the same name as a parameter does
// NOT reset the parameter to `undefined` during Creation Phase; it's a no-op
// unless/until an assignment line runs.
console.log("--- Q5: Parameter vs Inner var Hoisting ---");
{
  function checkParam(x) {
    console.log("Before `var x`:", x); // 42 (NOT undefined!)
    var x;
    console.log("After `var x` without assignment:", x); // still 42
    var x = 100;
    console.log("After `var x = 100`:", x); // 100
  }

  checkParam(42);
}

// ============================================================================
// Q6 (Tricky Output): Classic Nested Hoisting Interview Puzzle
// ============================================================================
// Explanation:
// Predict the output when an inner `var a` shadows an outer `var a`.
console.log("--- Q6: Classic Outer/Inner var Hoisting Puzzle ---");
{
  var x = 1;
  function tricky() {
    // Inner `var x` is hoisted to top of `tricky` as `undefined`, shadowing outer `x`!
    console.log("Inside tricky before assignment:", x); // undefined (NOT 1!)
    var x = 2;
    console.log("Inside tricky after assignment:", x); // 2
  }
  tricky();
  console.log("Outer x remains:", x); // 1
}
