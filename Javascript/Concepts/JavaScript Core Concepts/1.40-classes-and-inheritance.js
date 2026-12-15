/**
 * @Topic 1.40 Classes and Inheritance
 * @Summary ES6 `class`, `extends`, `super()`, private fields (`#`), `static`
 *   members, getters/setters, and key differences vs constructor functions.
 */

console.log("=== 1.40 Classes and Inheritance ===");

// -----------------------------------------------------------------------------
// Q1: Are ES6 classes truly a new inheritance model, and how do they differ
//     from ES5 constructor functions?
// Answer:
// - `class` is syntactic sugar over prototypal inheritance (`typeof MyClass === "function"`).
// - Key differences from `function` constructors:
//   1. Classes are NOT hoisted in a usable way (they are in a TDZ until evaluated).
//   2. Calling a class WITHOUT `new` throws a `TypeError` (cannot invoke normally).
//   3. All code inside a `class` body automatically runs in `"use strict"` mode.
//   4. Class prototype methods are non-enumerable by default (unlike `Fn.prototype.m = ...`).
// -----------------------------------------------------------------------------
class Vehicle {
  constructor(brand) {
    this.brand = brand;
  }
  describe() {
    return `Vehicle(${this.brand})`;
  }
}

console.log("Q1 typeof Vehicle:", typeof Vehicle); // "function"
console.log("Q1 prototype method enumerable:", Object.keys(Vehicle.prototype)); // [] (non-enumerable)

try {
  Vehicle("Toyota"); // Missing `new`
} catch (err) {
  console.log("Q1 class without new:", err.name, "-", err.message);
}

// -----------------------------------------------------------------------------
// Q2: How do `extends` and `super` work? What happens if you access `this`
//     before calling `super()` in a subclass constructor?
// Answer:
// - In a derived class (`class Car extends Vehicle`), `super(...args)` MUST be
//   called before accessing `this` inside `constructor()`; otherwise JS throws
//   a `ReferenceError` (because base constructor allocates/initializes `this`).
// - Inside methods, `super.method()` calls the parent prototype's method with
//   the current `this` preserved.
// -----------------------------------------------------------------------------
class ElectricCar extends Vehicle {
  constructor(brand, rangeKm) {
    super(brand); // Must happen before `this.rangeKm = ...`
    this.rangeKm = rangeKm;
  }

  describe() {
    return `${super.describe()} - ${this.rangeKm}km range`;
  }
}

const ev = new ElectricCar("Tesla", 500);
console.log("Q2 super.describe():", ev.describe());
console.log("Q2 instanceof checks:", ev instanceof ElectricCar, ev instanceof Vehicle); // true true

// -----------------------------------------------------------------------------
// Q3: How do ES2022 private class fields (`#field`) and methods work?
// Answer:
// - Prefixing a field/method with `#` enforces TRUE runtime encapsulation at
//   the engine level — accessing `obj.#balance` outside the class is a
//   `SyntaxError`!
// - Unlike TypeScript `private` (compile-time only) or `_convention`, `#` fields
//   cannot be seen via `Object.keys()` or `JSON.stringify()`.
// - Check if an object has a private field safely using `#field in obj`.
// -----------------------------------------------------------------------------
class BankAccount {
  #balance = 0;

  constructor(initial = 0) {
    this.#balance = initial;
  }

  deposit(amount) {
    if (amount <= 0) throw new RangeError("Amount must be positive");
    this.#balance += amount;
  }

  get balance() {
    return this.#balance;
  }

  static isAccount(obj) {
    return #balance in obj;
  }
}

const acc = new BankAccount(100);
acc.deposit(50);
console.log("Q3 getter balance:", acc.balance); // 150
console.log("Q3 Object.keys hides #balance:", Object.keys(acc)); // []
console.log("Q3 ergonomic brand check:", BankAccount.isAccount(acc), BankAccount.isAccount({})); // true false

// -----------------------------------------------------------------------------
// Q4: What are `static` properties/methods, and are they inherited by subclasses?
// Answer:
// - `static` members live on the Class constructor itself (`User.create()`),
//   NOT on `User.prototype` (instances cannot call `user.create()`).
// - YES, subclasses inherit static methods/fields because `SubClass`'s
//   `[[Prototype]]` is `BaseClass` (`Object.getPrototypeOf(ElectricCar) === Vehicle`).
// -----------------------------------------------------------------------------
class BaseModel {
  static tableName = "base";
  static info() {
    return `Table: ${this.tableName}`;
  }
}
class UserModel extends BaseModel {
  static tableName = "users";
}
console.log("Q4 inherited static method:", UserModel.info()); // "Table: users"

// -----------------------------------------------------------------------------
// Q5: What is the difference between class methods and class field arrow
//     functions (`handleClick = () => {}`)?
// Answer:
// - Prototype method (`handleClick() {}`): shared across all instances on
//   `Class.prototype`, but `this` can be lost if passed detached as a callback.
// - Arrow class field (`handleClick = () => {}`): lexically binds `this` to the
//   instance (useful for React/DOM callbacks), BUT creates a separate function
//   copy on EVERY instance (and isn't on the prototype for `super.handleClick()`).
// -----------------------------------------------------------------------------
class Button {
  constructor(label) {
    this.label = label;
  }
  protoClick() {
    return this?.label;
  }
  arrowClick = () => this.label;
}

const btn = new Button("Submit");
const detachedProto = btn.protoClick;
const detachedArrow = btn.arrowClick;
console.log("Q5 detached proto:", detachedProto()); // undefined
console.log("Q5 detached arrow:", detachedArrow()); // "Submit"
