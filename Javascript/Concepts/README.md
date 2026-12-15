# JavaScript & Browser Concepts — Interview Preparation Guide

A structured collection of JavaScript, Asynchronous Programming, and Browser Internals topics with interview questions, explanations, tricky output puzzles, and runnable `.js` examples inside each topic file.

---

## Table of Contents

- [1. JavaScript Core Concepts](#1-javascript-core-concepts) (43 topics)
- [2. JavaScript Asynchronous Programming](#2-javascript-asynchronous-programming) (11 topics)
- [3. Browser Internals and Web Fundamentals](#3-browser-internals-and-web-fundamentals) (15 topics)

---

## 1. JavaScript Core Concepts

Folder: [`JavaScript Core Concepts/`](./JavaScript%20Core%20Concepts/)

| # | Topic | File |
| --- | --- | --- |
| 1.1 | JavaScript Fundamentals | [1.01-javascript-fundamentals.js](./JavaScript%20Core%20Concepts/1.01-javascript-fundamentals.js) |
| 1.2 | `var`, `let` and `const` | [1.02-var-let-and-const.js](./JavaScript%20Core%20Concepts/1.02-var-let-and-const.js) |
| 1.3 | Data Types: Primitive vs Non-Primitive | [1.03-data-types-primitive-vs-non-primitive.js](./JavaScript%20Core%20Concepts/1.03-data-types-primitive-vs-non-primitive.js) |
| 1.4 | Type Coercion and Type Conversion | [1.04-type-coercion-and-type-conversion.js](./JavaScript%20Core%20Concepts/1.04-type-coercion-and-type-conversion.js) |
| 1.5 | `==` vs `===` | [1.05-double-equals-vs-triple-equals.js](./JavaScript%20Core%20Concepts/1.05-double-equals-vs-triple-equals.js) |
| 1.6 | Truthy and Falsy Values | [1.06-truthy-and-falsy-values.js](./JavaScript%20Core%20Concepts/1.06-truthy-and-falsy-values.js) |
| 1.7 | `null` vs `undefined` | [1.07-null-vs-undefined.js](./JavaScript%20Core%20Concepts/1.07-null-vs-undefined.js) |
| 1.8 | Scope: Global, Function, Block | [1.08-scope-global-function-block.js](./JavaScript%20Core%20Concepts/1.08-scope-global-function-block.js) |
| 1.9 | Lexical Scope | [1.09-lexical-scope.js](./JavaScript%20Core%20Concepts/1.09-lexical-scope.js) |
| 1.10 | Scope Chain | [1.10-scope-chain.js](./JavaScript%20Core%20Concepts/1.10-scope-chain.js) |
| 1.11 | Hoisting | [1.11-hoisting.js](./JavaScript%20Core%20Concepts/1.11-hoisting.js) |
| 1.12 | Temporal Dead Zone (TDZ) | [1.12-temporal-dead-zone.js](./JavaScript%20Core%20Concepts/1.12-temporal-dead-zone.js) |
| 1.13 | Closures | [1.13-closures.js](./JavaScript%20Core%20Concepts/1.13-closures.js) |
| 1.14 | Callback Functions | [1.14-callback-functions.js](./JavaScript%20Core%20Concepts/1.14-callback-functions.js) |
| 1.15 | Higher-Order Functions (HOF) | [1.15-higher-order-functions.js](./JavaScript%20Core%20Concepts/1.15-higher-order-functions.js) |
| 1.16 | First-Class Functions | [1.16-first-class-functions.js](./JavaScript%20Core%20Concepts/1.16-first-class-functions.js) |
| 1.17 | Pure vs Impure Functions | [1.17-pure-vs-impure-functions.js](./JavaScript%20Core%20Concepts/1.17-pure-vs-impure-functions.js) |
| 1.18 | Anonymous Functions | [1.18-anonymous-functions.js](./JavaScript%20Core%20Concepts/1.18-anonymous-functions.js) |
| 1.19 | Arrow Functions vs Normal Functions | [1.19-arrow-functions-vs-normal-functions.js](./JavaScript%20Core%20Concepts/1.19-arrow-functions-vs-normal-functions.js) |
| 1.20 | The `this` Keyword | [1.20-the-this-keyword.js](./JavaScript%20Core%20Concepts/1.20-the-this-keyword.js) |
| 1.21 | `call()`, `apply()`, `bind()` | [1.21-call-apply-bind.js](./JavaScript%20Core%20Concepts/1.21-call-apply-bind.js) |
| 1.22 | IIFE | [1.22-iife.js](./JavaScript%20Core%20Concepts/1.22-iife.js) |
| 1.23 | Recursion | [1.23-recursion.js](./JavaScript%20Core%20Concepts/1.23-recursion.js) |
| 1.24 | Currying | [1.24-currying.js](./JavaScript%20Core%20Concepts/1.24-currying.js) |
| 1.25 | Function Composition | [1.25-function-composition.js](./JavaScript%20Core%20Concepts/1.25-function-composition.js) |
| 1.26 | Rest and Spread Operators | [1.26-rest-and-spread-operators.js](./JavaScript%20Core%20Concepts/1.26-rest-and-spread-operators.js) |
| 1.27 | Destructuring | [1.27-destructuring.js](./JavaScript%20Core%20Concepts/1.27-destructuring.js) |
| 1.28 | Optional Chaining (`?.`) | [1.28-optional-chaining.js](./JavaScript%20Core%20Concepts/1.28-optional-chaining.js) |
| 1.29 | Nullish Coalescing (`??`) | [1.29-nullish-coalescing.js](./JavaScript%20Core%20Concepts/1.29-nullish-coalescing.js) |
| 1.30 | Short Circuit Evaluation | [1.30-short-circuit-evaluation.js](./JavaScript%20Core%20Concepts/1.30-short-circuit-evaluation.js) |
| 1.31 | Shallow Copy vs Deep Copy | [1.31-shallow-copy-vs-deep-copy.js](./JavaScript%20Core%20Concepts/1.31-shallow-copy-vs-deep-copy.js) |
| 1.32 | Object and Array Methods | [1.32-object-and-array-methods.js](./JavaScript%20Core%20Concepts/1.32-object-and-array-methods.js) |
| 1.33 | `map()`, `filter()`, `reduce()`, `find()` | [1.33-map-filter-reduce-find.js](./JavaScript%20Core%20Concepts/1.33-map-filter-reduce-find.js) |
| 1.34 | `forEach()` vs `map()` | [1.34-forEach-vs-map.js](./JavaScript%20Core%20Concepts/1.34-forEach-vs-map.js) |
| 1.35 | `some()` vs `every()` | [1.35-some-vs-every.js](./JavaScript%20Core%20Concepts/1.35-some-vs-every.js) |
| 1.36 | `slice()` vs `splice()` | [1.36-slice-vs-splice.js](./JavaScript%20Core%20Concepts/1.36-slice-vs-splice.js) |
| 1.37 | `Object.freeze()` vs `Object.seal()` | [1.37-object-freeze-vs-object-seal.js](./JavaScript%20Core%20Concepts/1.37-object-freeze-vs-object-seal.js) |
| 1.38 | Prototype | [1.38-prototype.js](./JavaScript%20Core%20Concepts/1.38-prototype.js) |
| 1.39 | Prototypal Inheritance | [1.39-prototypal-inheritance.js](./JavaScript%20Core%20Concepts/1.39-prototypal-inheritance.js) |
| 1.40 | Classes and Inheritance | [1.40-classes-and-inheritance.js](./JavaScript%20Core%20Concepts/1.40-classes-and-inheritance.js) |
| 1.41 | ES6+ Features Cheat Sheet | [1.41-es6-plus-features-cheat-sheet.js](./JavaScript%20Core%20Concepts/1.41-es6-plus-features-cheat-sheet.js) |
| 1.42 | Modules: CommonJS vs ES Modules | [1.42-modules-commonjs-vs-es-modules.js](./JavaScript%20Core%20Concepts/1.42-modules-commonjs-vs-es-modules.js) |
| 1.43 | Interview Rapid-Fire for Section 1 | [1.43-interview-rapid-fire-section-1.js](./JavaScript%20Core%20Concepts/1.43-interview-rapid-fire-section-1.js) |

---

## 2. JavaScript Asynchronous Programming

Folder: [`JavaScript Asynchronous Programming/`](./JavaScript%20Asynchronous%20Programming/)

| # | Topic | File |
| --- | --- | --- |
| 2.1 | Synchronous vs Asynchronous | [2.01-synchronous-vs-asynchronous.js](./JavaScript%20Asynchronous%20Programming/2.01-synchronous-vs-asynchronous.js) |
| 2.2 | The Runtime Model: Call Stack, Web APIs, Queues, Event Loop | [2.02-runtime-model-call-stack-web-apis-queues-event-loop.js](./JavaScript%20Asynchronous%20Programming/2.02-runtime-model-call-stack-web-apis-queues-event-loop.js) |
| 2.3 | Callbacks, Callback Hell and Promise Hell | [2.03-callbacks-callback-hell-and-promise-hell.js](./JavaScript%20Asynchronous%20Programming/2.03-callbacks-callback-hell-and-promise-hell.js) |
| 2.4 | Promises, States and Chaining | [2.04-promises-states-and-chaining.js](./JavaScript%20Asynchronous%20Programming/2.04-promises-states-and-chaining.js) |
| 2.5 | Promise Methods | [2.05-promise-methods.js](./JavaScript%20Asynchronous%20Programming/2.05-promise-methods.js) |
| 2.6 | Async/Await and Error Handling | [2.06-async-await-and-error-handling.js](./JavaScript%20Asynchronous%20Programming/2.06-async-await-and-error-handling.js) |
| 2.7 | Sequential vs Parallel API Calls | [2.07-sequential-vs-parallel-api-calls.js](./JavaScript%20Asynchronous%20Programming/2.07-sequential-vs-parallel-api-calls.js) |
| 2.8 | Fetch API and Axios | [2.08-fetch-api-and-axios.js](./JavaScript%20Asynchronous%20Programming/2.08-fetch-api-and-axios.js) |
| 2.9 | AbortController, Request Cancellation and Race Conditions | [2.09-abortcontroller-request-cancellation-and-race-conditions.js](./JavaScript%20Asynchronous%20Programming/2.09-abortcontroller-request-cancellation-and-race-conditions.js) |
| 2.10 | Async Iterators and Generators | [2.10-async-iterators-and-generators.js](./JavaScript%20Asynchronous%20Programming/2.10-async-iterators-and-generators.js) |
| 2.11 | Timers and Scheduling APIs | [2.11-timers-and-scheduling-apis.js](./JavaScript%20Asynchronous%20Programming/2.11-timers-and-scheduling-apis.js) |

---

## 3. Browser Internals and Web Fundamentals

Folder: [`Browser Internals and Web Fundamentals/`](./Browser%20Internals%20and%20Web%20Fundamentals/)

| # | Topic | File |
| --- | --- | --- |
| 3.1 | How the Browser Works (Architecture) | [3.01-how-the-browser-works-architecture.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.01-how-the-browser-works-architecture.js) |
| 3.2 | Critical Rendering Path (CRP) | [3.02-critical-rendering-path.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.02-critical-rendering-path.js) |
| 3.3 | Reflow, Repaint and Compositing | [3.03-reflow-repaint-and-compositing.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.03-reflow-repaint-and-compositing.js) |
| 3.4 | DOM, DOM Manipulation and Traversal | [3.04-dom-manipulation-and-traversal.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.04-dom-manipulation-and-traversal.js) |
| 3.5 | Virtual DOM and DOM vs Virtual DOM | [3.05-virtual-dom-and-dom-vs-virtual-dom.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.05-virtual-dom-and-dom-vs-virtual-dom.js) |
| 3.6 | Events: Bubbling, Capturing, Delegation, Propagation | [3.06-events-bubbling-capturing-delegation-propagation.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.06-events-bubbling-capturing-delegation-propagation.js) |
| 3.7 | JavaScript Parsing and Execution | [3.07-javascript-parsing-and-execution.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.07-javascript-parsing-and-execution.js) |
| 3.8 | Browser Storage | [3.08-browser-storage.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.08-browser-storage.js) |
| 3.9 | Caching and Browser Caching | [3.09-caching-and-browser-caching.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.09-caching-and-browser-caching.js) |
| 3.10 | Service Workers, Web Workers, Shared Workers | [3.10-service-workers-web-workers-shared-workers.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.10-service-workers-web-workers-shared-workers.js) |
| 3.11 | WebSockets and Server-Sent Events | [3.11-websockets-and-server-sent-events.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.11-websockets-and-server-sent-events.js) |
| 3.12 | CORS, Preflight and Same-Origin Policy | [3.12-cors-preflight-and-same-origin-policy.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.12-cors-preflight-and-same-origin-policy.js) |
| 3.13 | HTTP, HTTPS, Methods, Status Codes, Headers | [3.13-http-https-methods-status-codes-headers.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.13-http-https-methods-status-codes-headers.js) |
| 3.14 | DNS, TCP and TLS Handshake, CDN | [3.14-dns-tcp-tls-handshake-cdn.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.14-dns-tcp-tls-handshake-cdn.js) |
| 3.15 | Browser DevTools Skills | [3.15-browser-devtools-skills.js](./Browser%20Internals%20and%20Web%20Fundamentals/3.15-browser-devtools-skills.js) |
