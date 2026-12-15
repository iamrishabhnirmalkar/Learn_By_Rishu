/**
 * ============================================================================
 * 1.40 Classes and Inheritance — Complete Deep Explanation
 * ============================================================================
 *
 * Introduced in ES6 (2015) and expanded heavily in ES2022, JavaScript `class`
 * syntax gives developers a clean, declarative API over the prototype system.
 * Still, JS classes have critical differences from Java/C++ classes AND from
 * legacy ES5 constructor functions.
 *
 * We will break this topic into 6 core concepts:
 *   1. `class` Under the Hood — Syntactic Sugar + 5 Crucial Differences vs ES5
 *   2. `extends` & `super`: Dual Prototype Chain & `super()` Before `this` Rule
 *   3. ES2022 Private Fields (`#field`), Private Methods (`#fn()`), & `#x in obj`
 *   4. `static` Members, Static Inheritance, & Static Init Blocks (`static {}`)
 *   5. Getters, Setters, & Computed Method Names
 *   6. Prototype Methods vs Class Field Arrow Functions (`fn = () => {}`)
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.40-classes-and-inheritance.js
 */

// ============================================================================
// CONCEPT 1: `class` Under the Hood & Differences vs ES5 Functions
// ============================================================================
// `typeof MyClass === "function"` — classes STILL compile down to constructor
// functions and `MyClass.prototype`!
//
// Yet 5 strict spec differences make `class` safer than ES5 `function`:
//   1. NOT callable without `new`: `Vehicle("BMW")` throws `TypeError`.
//   2. TDZ (not hoisted cleanly): Accessing `class Foo` before its declaration
//      line throws `ReferenceError` (unlike `function Foo` declarations!).
//   3. Automatic `"use strict"`: Every line inside a `class` body runs in
//      strict mode automatically.
//   4. Prototype methods are NON-ENUMERABLE (`Object.keys(Vehicle.prototype)`
//      is `[]`, matching built-ins like `Array.prototype`).
//   5. Built-in `extends` links BOTH prototypes AND constructors (`static`
//      inheritance!).

console.log("=== CONCEPT 1: Class Internals vs ES5 Functions ===");
{
  class Vehicle {
    constructor(brand) {
      this.brand = brand;
    }
    describe() {
      return `Vehicle(${this.brand})`;
    }
  }

  console.log("typeof Vehicle:", typeof Vehicle); // "function"
  console.log(
    "Method lives on Vehicle.prototype?",
    typeof Vehicle.prototype.describe === "function"
  ); // true
  console.log("Prototype keys (non-enumerable):", Object.keys(Vehicle.prototype)); // []

  try {
    Vehicle("BMW"); // missing `new`
  } catch (err) {
    console.log("Calling class without new:", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 2: `extends` & `super` — Dual Prototype Chain & `this` Rule
// ============================================================================
// When `class ElectricCar extends Vehicle`:
//   JavaScript wires TWO separate `[[Prototype]]` links!
//
//   1) Instance Chain (for methods like `.describe()`):
//        ev --> ElectricCar.prototype --> Vehicle.prototype --> Object.prototype --> null
//
//   2) Constructor Chain (for inherited `static` methods!):
//        ElectricCar --> Vehicle --> Function.prototype --> Object.prototype --> null
//
// Why `super(...)` MUST be called before accessing `this` in `constructor()`:
//   - In a base class, JS allocates a fresh `this` object before entering `constructor`.
//   - In a DERIVED class (`extends`), JS leaves `this` UNINITIALIZED until
//     `super(...)` runs and lets the parent class (which might even be a built-in
//     like `Error` or `Array`!) allocate and initialize `this`!
//   - Accessing `this` before `super()` throws `ReferenceError`!
//
// Inside methods: `super.method()` calls `Parent.prototype.method` while keeping
// `this` bound to the current instance!

console.log("\n=== CONCEPT 2: extends, super(), & Dual Prototype Chain ===");
{
  class Vehicle {
    constructor(brand) {
      this.brand = brand;
    }
    describe() {
      return `Vehicle(${this.brand})`;
    }
  }

  class ElectricCar extends Vehicle {
    constructor(brand, rangeKm) {
      // Using `this` here before `super(brand)` would throw ReferenceError!
      super(brand);
      this.rangeKm = rangeKm;
    }

    describe() {
      return `${super.describe()} [EV ${this.rangeKm}km]`;
    }
  }

  const ev = new ElectricCar("Tesla", 500);
  console.log("ev.describe():", ev.describe());
  console.log(
    "Instance proto chain   :",
    Object.getPrototypeOf(ElectricCar.prototype) === Vehicle.prototype
  ); // true
  console.log(
    "Constructor proto chain:",
    Object.getPrototypeOf(ElectricCar) === Vehicle
  ); // true!
}

// ============================================================================
// CONCEPT 3: ES2022 Private Fields (`#`), Private Methods, & Brand Checks
// ============================================================================
// Prefixing a field or method with `#` creates TRUE runtime privacy enforced by
// the JS engine (unlike `_balance` convention or TypeScript `private`, which
// disappears at runtime!):
//   - Accessing `acc.#balance` outside the class body is a `SyntaxError`!
//   - Private fields are NOT own string properties (`Object.keys`, `for...in`,
//     and `JSON.stringify` cannot see them).
//   - Subclasses CANNOT access parent `#private` fields directly (true encapsulation!).
//   - Ergonomic Brand Check: `#balance in obj` returns `true` ONLY if `obj`
//     was genuinely created by `BankAccount` (never fooled by fake duck-typed objects!).

console.log("\n=== CONCEPT 3: ES2022 Private Fields & Brand Checks ===");
{
  class BankAccount {
    #balance = 0;

    constructor(initial = 0) {
      this.#validate(initial);
      this.#balance = initial;
    }

    #validate(amount) {
      if (typeof amount !== "number" || amount < 0) {
        throw new RangeError("Amount must be >= 0");
      }
    }

    deposit(amount) {
      this.#validate(amount);
      this.#balance += amount;
    }

    get balance() {
      return this.#balance;
    }

    static isBankAccount(obj) {
      return obj !== null && typeof obj === "object" && #balance in obj;
    }
  }

  const acc = new BankAccount(100);
  acc.deposit(50);
  console.log("Balance via getter:", acc.balance); // 150
  console.log("Object.keys(acc)  :", Object.keys(acc)); // []
  console.log(
    "Brand check real vs fake:",
    BankAccount.isBankAccount(acc),
    BankAccount.isBankAccount({ balance: 999 })
  ); // true false
}

// ============================================================================
// CONCEPT 4: `static` Members, Static Inheritance, & `static {}` Init Blocks
// ============================================================================
// - `static` fields and methods belong to the CLASS constructor itself, NOT
//   `Class.prototype` (instances cannot call `user.create()`).
// - Because `SubClass.[[Prototype]] === BaseClass`, subclasses INHERIT static
//   methods, and `this` inside `SubClass.info()` points to `SubClass`!
// - ES2022 `static { ... }` blocks run once at class definition time for complex
//   static setup (and can access `#private` static fields!).

console.log("\n=== CONCEPT 4: static Members & Static Inheritance ===");
{
  class BaseModel {
    static tableName = "base";
    static info() {
      return `Model table = ${this.tableName}`;
    }
  }

  class UserModel extends BaseModel {
    static tableName = "users";
    static #secretSalt;
    static {
      // Runs once when UserModel is evaluated
      this.#secretSalt = "salt_v1";
    }
    static getSaltTag() {
      return this.#secretSalt;
    }
  }

  console.log("Inherited static info():", UserModel.info()); // "Model table = users"
  console.log("Static block init value:", UserModel.getSaltTag()); // "salt_v1"
}

// ============================================================================
// CONCEPT 5: Getters, Setters, & Extending Built-Ins (`Error`, `Array`)
// ============================================================================
// - `get prop()` / `set prop(v)` live on `Class.prototype` as accessor
//   descriptors (non-enumerable), giving you validation/computed properties
//   while looking like normal property access (`user.fullName`).
// - Unlike ES5 constructor functions, ES6 `class HttpError extends Error`
//   cleanly subclasses built-in exotic constructors (`Error`, `Array`, `Map`)!

console.log("\n=== CONCEPT 5: Getters/Setters & Extending Error ===");
{
  class HttpError extends Error {
    constructor(status, message) {
      super(message);
      this.name = "HttpError";
      this.status = status;
    }
    get isClientError() {
      return this.status >= 400 && this.status < 500;
    }
  }

  const err = new HttpError(404, "Not Found");
  console.log(err.name, err.status, "| clientError?", err.isClientError, "| instanceof Error?", err instanceof Error);
}

// ============================================================================
// CONCEPT 6: Prototype Methods vs Class Field Arrow Functions
// ============================================================================
// Look carefully at the memory vs `this`-binding tradeoff:
//
//   +-------------------------+-----------------------+------------------------+
//   | Pattern                 | Memory (1,000 objs)   | Detached Callback `this`|
//   +-------------------------+-----------------------+------------------------+
//   | `onClick() {}`          | 1 shared function     | LOST (`undefined`!)    |
//   | `onClick = () => {}`    | 1,000 function copies | BOUND to instance!     |
//   +-------------------------+-----------------------+------------------------+
//
// Note: Arrow class fields sit on the INSTANCE (not the prototype), so
// subclasses cannot call `super.onClick()` on them!

console.log("\n=== CONCEPT 6: Prototype Method vs Arrow Class Field ===");
{
  class Button {
    constructor(label) {
      this.label = label;
    }
    protoClick() {
      return this?.label;
    }
    arrowClick = () => this.label;
  }

  const b1 = new Button("Save");
  const b2 = new Button("Cancel");

  const detachedProto = b1.protoClick;
  const detachedArrow = b1.arrowClick;

  console.log("Detached protoClick():", detachedProto()); // undefined (this lost!)
  console.log("Detached arrowClick():", detachedArrow()); // "Save" (lexically bound!)
  console.log("protoClick shared?   :", b1.protoClick === b2.protoClick); // true
  console.log("arrowClick shared?   :", b1.arrowClick === b2.arrowClick); // false
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// A domain model combining base `Shape`, derived `Rectangle`, private `#id`,
// getter `area`, and `static` factory method.
//
// Concept Summary Table:
//   +-------------------------+------------------------------------------------+
//   | Feature                 | Behavior                                       |
//   +-------------------------+------------------------------------------------+
//   | `class`                 | Strict-mode TDZ sugar over prototypes          |
//   | `extends` + `super()`   | Dual chain (instance & static); `super` first  |
//   | `#private` + `#x in o`  | True runtime encapsulation + brand check       |
//   | `static` + `static {}`  | Lives on constructor; inherited by subclasses  |
//   | `fn = () => {}` field   | Instance-bound `this`, per-instance memory     |
//   +-------------------------+------------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  class Shape {
    static #nextId = 1;
    #id;

    constructor(kind) {
      this.#id = Shape.#nextId++;
      this.kind = kind;
    }

    get id() {
      return this.#id;
    }

    describe() {
      return `${this.kind}#${this.#id}`;
    }
  }

  class Rectangle extends Shape {
    constructor(width, height) {
      super("Rect");
      this.width = width;
      this.height = height;
    }
    get area() {
      return this.width * this.height;
    }
    static square(size) {
      return new Rectangle(size, size);
    }
    describe() {
      return `${super.describe()} (area=${this.area})`;
    }
  }

  const sq = Rectangle.square(5);
  const rect = new Rectangle(4, 6);
  console.log(sq.describe(), "|", rect.describe());
  console.log("instanceof Shape?", sq instanceof Shape); // true
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Prototypes                     (See 1.38-prototype.js)
//   2. Prototypal Inheritance         (See 1.39-prototypal-inheritance.js)
//   3. The `this` Keyword             (See 1.20-the-this-keyword.js)
//   4. Temporal Dead Zone             (See 1.12-temporal-dead-zone.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What is `typeof class User {}`?
//     -> `"function"`.
//
// Q2: What happens if a subclass constructor reads `this.x` BEFORE calling `super()`?
//     -> Throws `ReferenceError: Must call super constructor in derived class
//        before accessing 'this' or returning from derived constructor`.
//
// Q3: Are methods defined inside `class A { foo() {} }` enumerable in
//     `Object.keys(A.prototype)`?
//     -> NO (they are non-enumerable by default).
//
// Q4: Can a subclass directly read its parent class's `#privateField`?
//     -> NO (`SyntaxError`; `#` private fields are lexically scoped strictly to
//        the enclosing class body!).
//
// Q5: What does `Object.getPrototypeOf(SubClass)` equal when `class SubClass extends BaseClass`?
//     -> `BaseClass` (that's how `static` methods/fields are inherited!).
//
// Q6 (Coding): Write a `Counter` class with a `#count` private field, `inc()`,
//     `dec()` (clamped >= 0), and a `value` getter.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q1 typeof class:", typeof class User {}); // "function"

  class Counter {
    #count = 0;
    inc() {
      this.#count++;
      return this;
    }
    dec() {
      if (this.#count > 0) this.#count--;
      return this;
    }
    get value() {
      return this.#count;
    }
  }
  const c = new Counter();
  console.log("Q6 Counter:", c.inc().inc().dec().value); // 1
}
