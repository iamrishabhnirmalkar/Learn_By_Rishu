/**
 * ============================================================================
 * 3.6 Events: Bubbling, Capturing, Delegation, Propagation — Complete Deep Explanation
 * ============================================================================
 *
 * Almost every user interaction in the browser — clicks, keystrokes, scrolls,
 * form submits — flows through the DOM Event Propagation pipeline. Mastering
 * the 3 phases, delegation, and passive listeners prevents subtle UI bugs and
 * scroll jank.
 *
 * We will break this topic into 6 core concepts:
 *   1. The 3 Phases of DOM Event Flow (Capturing -> Target -> Bubbling)
 *   2. Non-Bubbling Events (`focus`/`blur` vs `focusin`/`focusout`, `mouseenter`)
 *   3. `event.target` vs `event.currentTarget` vs `event.relatedTarget`
 *   4. `stopPropagation()` vs `stopImmediatePropagation()` vs `preventDefault()`
 *   5. Event Delegation Pattern (O(1) Listeners with `closest()`)
 *   6. Listener Options (`{ capture, once, passive, signal }`) & Scroll Performance
 *
 * Followed by:
 *   7. Putting Everything Together (Full 3-Phase DOM Event Dispatcher Simulator)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.06-events-bubbling-capturing-delegation-propagation.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: The 3 Phases of DOM Event Flow
// ============================================================================
// When you click a `<span>` inside `<button>` inside `<ul>` inside `<body>`:
//
//   window ──► document ──► html ──► body ──► ul ──► button   | Phase 1: CAPTURING (1)
//                                                       │     | (top-down; capture: true)
//                                                       ▼     |
//                                                     span    | Phase 2: AT_TARGET (2)
//                                                       │     | (registration order!)
//                                                       ▼     |
//   window ◄── document ◄── html ◄── body ◄── ul ◄── button   | Phase 3: BUBBLING (3)
//                                                             | (bottom-up; default)
//
// Phase Breakdown:
//   1. Capturing Phase (`event.eventPhase === 1`):
//      Travels DOWN from `window` to target's parent. Fires ONLY listeners
//      registered with `{ capture: true }` (or legacy 3rd arg `true`).
//   2. Target Phase (`event.eventPhase === 2`):
//      Fires on `event.target` itself. In modern browsers (DOM spec), listeners
//      attached directly to the target fire in **registration order**,
//      regardless of whether `capture` was `true` or `false`!
//   3. Bubbling Phase (`event.eventPhase === 3`):
//      Travels UP from target's parent back to `window`. Fires ONLY non-capture
//      listeners, and ONLY when `event.bubbles === true`.

console.log("=== CONCEPT 1: Propagation Path Construction ===");
{
  function buildPropagationPath(target) {
    const capturePath = [];
    let curr = target.parent;
    while (curr) {
      capturePath.unshift(curr.name);
      curr = curr.parent;
    }
    const bubblePath = [...capturePath].reverse();
    return {
      phase1_capture: capturePath,
      phase2_target: target.name,
      phase3_bubble: bubblePath,
    };
  }

  const win = { name: "window", parent: null };
  const body = { name: "body", parent: win };
  const btn = { name: "button", parent: body };
  const icon = { name: "span.icon", parent: btn };
  console.log(buildPropagationPath(icon));
}

// ============================================================================
// CONCEPT 2: Which Events Do NOT Bubble?
// ============================================================================
// Not every DOM event bubbles!
//   - Do NOT bubble: `focus`, `blur`, `mouseenter`, `mouseleave`, `load`,
//     `unload`, `scroll` (on elements; `scroll` on `document` bubbles to `window`).
//   - Bubble equivalents: `focusin`, `focusout`, `mouseover`, `mouseout`.
//
// Pro Tip:
//   Even though `focus` does NOT bubble, it STILL travels down during the
//   **Capturing Phase**! So `form.addEventListener("focus", fn, { capture: true })`
//   can intercept focus on any child input!

console.log("\n=== CONCEPT 2: Bubbling vs Non-Bubbling Event Guide ===");
{
  const eventTable = [
    { event: "click / input / change", bubbles: true, delegationNote: "Works in bubbling phase" },
    { event: "focus / blur", bubbles: false, delegationNote: "Use focusin/focusout OR capture:true" },
    { event: "mouseenter / mouseleave", bubbles: false, delegationNote: "Use mouseover/mouseout if bubbling needed" },
    { event: "submit", bubbles: true, delegationNote: "Bubbles in modern browsers" },
  ];
  console.table(eventTable);
}

// ============================================================================
// CONCEPT 3: `event.target` vs `event.currentTarget` vs `event.relatedTarget`
// ============================================================================
//   - `event.target`: The deepest DOM element where the event ORIGINATED
//     (e.g., the `<span>` icon inside a `<button>`). Never changes during flow.
//   - `event.currentTarget`: The element whose listener is CURRENTLY executing
//     (e.g., the `<ul id="menu">` holding a delegated handler).
//   - `event.relatedTarget`: Used in transition events (`mouseover`/`mouseout`,
//     `focusin`/`focusout`) for the secondary element being entered or left.
//
// Arrow Function Gotcha:
//   Inside a normal `function(e)` listener, `this === e.currentTarget`.
//   Inside an arrow function `(e) => {}`, `this` is lexically bound (often
//   `undefined` or outer scope), NOT `e.currentTarget`! Always use
//   `e.currentTarget`!
//
// Async Gotcha:
//   `event.currentTarget` is ONLY set while the synchronous listener executes;
//   after the handler finishes, `event.currentTarget` resets to `null`! Capture
//   it in a local variable (`const container = e.currentTarget`) before any `await`.

// ============================================================================
// CONCEPT 4: `stopPropagation()` vs `stopImmediatePropagation()` vs `preventDefault()`
// ============================================================================
//   +-----------------------------------+----------------------+----------------------------+
//   | Method                            | Cancels Browser Act? | Stops Other Listeners?     |
//   +-----------------------------------+----------------------+----------------------------+
//   | `event.preventDefault()`          | YES (if cancelable)  | NO (still captures/bubbles)|
//   | `event.stopPropagation()`         | NO                   | Stops OTHER nodes, NOT     |
//   |                                   |                      | remaining listeners on SAME|
//   |                                   |                      | element!                   |
//   | `event.stopImmediatePropagation()`| NO                   | Stops OTHER nodes AND any  |
//   |                                   |                      | remaining listeners on SAME|
//   |                                   |                      | element!                   |
//   +-----------------------------------+----------------------+----------------------------+

console.log("\n=== CONCEPT 3 & 4: Target vs CurrentTarget & Propagation Control ===");
{
  function simulatePropagationControls() {
    const results = [];
    const handlers = [
      (e) => {
        results.push(`h1(current=${e.currentTarget}, target=${e.target}) -> stopPropagation`);
        e.stopPropagation = true;
      },
      () => results.push("h2 on SAME element STILL runs after stopPropagation!"),
    ];
    const event = { target: "span.icon", currentTarget: "button", stopPropagation: false };
    for (const h of handlers) h(event);
    results.push(event.stopPropagation ? "parent skipped" : "parent ran");
    return results;
  }
  console.log(simulatePropagationControls());
}

// ============================================================================
// CONCEPT 5: Event Delegation Pattern (O(1) Listeners with `closest()`)
// ============================================================================
// Instead of attaching 1,000 `click` listeners to 1,000 `<li>` items:
//   Attach ONE listener to the parent `<ul>`!
//
// Why Delegation Wins:
//   1. Memory & Setup: O(1) listener instead of O(N) closures in memory.
//   2. Dynamic Children: Newly added `<li>` rows work automatically with zero
//      extra `addEventListener` calls!
//
// Safe Delegation Checklist:
//   1. Clicks inside `<button><svg/><span/></button>` have `e.target === svg`!
//      Always resolve the semantic target with `e.target.closest("button[data-action]")`.
//   2. Guard that the matched element is actually inside `e.currentTarget`:
//      `if (!btn || !e.currentTarget.contains(btn)) return;`
//      (This handles cases where `e.currentTarget` itself sits inside another `.item`!)
//   3. Caveat: If a child calls `stopPropagation()`, the delegated parent
//      listener never sees the event! (Reason #1 why blind `stopPropagation()`
//      breaks analytics, dropdown close-on-outside-click, and delegation.)

console.log("\n=== CONCEPT 5: Guarded Browser Delegation Helper ===");
{
  function setupBrowserDelegation(selector) {
    if (typeof document === "undefined") {
      return "Guarded (Node.js): skipped attaching real document listener.";
    }
    const list = document.querySelector(selector);
    if (!list) return "Element not found";
    list.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (btn && e.currentTarget.contains(btn)) {
        console.log("Delegated action:", btn.dataset.action);
      }
    });
    return "Attached delegated click listener.";
  }

  console.log(setupBrowserDelegation("#todo-list"));
}

// ============================================================================
// CONCEPT 6: Listener Options (`capture`, `once`, `passive`, `signal`)
// ============================================================================
//   - `{ capture: true }`: Run during Capturing Phase instead of Bubbling Phase.
//   - `{ once: true }`: Automatically removes the listener after first fire.
//   - `{ passive: true }`: Promises the browser this listener will NEVER call
//     `event.preventDefault()`.
//     * Why it matters: On `touchstart` / `wheel`, if a listener is NOT passive,
//       the Compositor Thread must freeze scrolling and ask the Main Thread if JS
//       called `preventDefault()`! Modern browsers default document/window
//       `touchstart`/`touchmove`/`wheel` to `passive: true` to stop scroll jank.
//   - `{ signal: abortController.signal }`: Cleanly unsubscribes multiple
//     listeners in one `abortController.abort()` call (great for cleanup!).

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Full 3-Phase DOM Event Dispatcher supporting `capture`, `once`, `bubbles`,
// `target` vs `currentTarget`, `closest()`, `stopPropagation()`, and
// `stopImmediatePropagation()`.
//
//   +------------------------------+------------------------------------------+
//   | Event Concept                | Role in Event Dispatcher Below           |
//   +------------------------------+------------------------------------------+
//   | 3-Phase Flow                 | Capturing -> Target -> Bubbling loops    |
//   | Target Phase Ordering        | Runs target listeners in insertion order |
//   | `closest()` Delegation       | Matches `li.todo-item` from inner `span` |
//   | Propagation Control          | Tests `stopPropagation` & `once` cleanup |
//   +------------------------------+------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  class EventNode {
    constructor(name, parent = null) {
      this.name = name;
      this.parent = parent;
      this.listeners = new Map();
    }

    addEventListener(type, fn, options = false) {
      const capture = typeof options === "boolean" ? options : Boolean(options.capture);
      const once = typeof options === "object" ? Boolean(options.once) : false;
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push({ fn, capture, once });
    }

    closest(name) {
      let curr = this;
      while (curr) {
        if (curr.name === name) return curr;
        curr = curr.parent;
      }
      return null;
    }
  }

  function dispatchDomEvent(target, type, { bubbles = true, cancelable = true } = {}) {
    const path = [];
    let curr = target;
    while (curr) {
      path.unshift(curr);
      curr = curr.parent;
    }

    const event = {
      type,
      target,
      currentTarget: null,
      bubbles,
      cancelable,
      defaultPrevented: false,
      propagationStopped: false,
      immediateStopped: false,
      eventPhase: 0,
      preventDefault() {
        if (this.cancelable) this.defaultPrevented = true;
      },
      stopPropagation() {
        this.propagationStopped = true;
      },
      stopImmediatePropagation() {
        this.propagationStopped = true;
        this.immediateStopped = true;
      },
    };

    const invokeListeners = (node, wantCapture, isTargetPhase) => {
      event.currentTarget = node;
      const list = [...(node.listeners.get(type) || [])];
      for (const entry of list) {
        if (event.immediateStopped) break;
        if (isTargetPhase || entry.capture === wantCapture) {
          entry.fn(event);
          if (entry.once) {
            const arr = node.listeners.get(type);
            const idx = arr.indexOf(entry);
            if (idx !== -1) arr.splice(idx, 1);
          }
        }
      }
      event.currentTarget = null;
    };

    // Phase 1: Capturing (ancestors top-down)
    event.eventPhase = 1;
    for (let i = 0; i < path.length - 1; i++) {
      if (event.propagationStopped) break;
      invokeListeners(path[i], true, false);
    }

    // Phase 2: Target
    if (!event.propagationStopped) {
      event.eventPhase = 2;
      invokeListeners(target, false, true);
    }

    // Phase 3: Bubbling (ancestors bottom-up)
    if (bubbles && !event.propagationStopped) {
      event.eventPhase = 3;
      for (let i = path.length - 2; i >= 0; i--) {
        if (event.propagationStopped) break;
        invokeListeners(path[i], false, false);
      }
    }

    return event;
  }

  const windowNode = new EventNode("window");
  const ulNode = new EventNode("ul.todo-list", windowNode);
  const liNode = new EventNode("li.todo-item", ulNode);
  const iconSpan = new EventNode("span.delete-icon", liNode);

  const trace = [];
  windowNode.addEventListener("click", () => trace.push("1. window (capture)"), { capture: true });
  ulNode.addEventListener("click", () => trace.push("2. ul (capture)"), true);
  iconSpan.addEventListener("click", () => trace.push("3. span (target)"), { once: true });
  liNode.addEventListener("click", () => trace.push("4. li (bubble)"));
  ulNode.addEventListener("click", (e) => {
    const item = e.target.closest("li.todo-item");
    trace.push(`5. ul delegated -> target=${e.target.name}, current=${e.currentTarget.name}, item=${item?.name}`);
  });
  windowNode.addEventListener("click", () => trace.push("6. window (bubble)"));

  dispatchDomEvent(iconSpan, "click");
  console.log("First click propagation trace:");
  trace.forEach((line) => console.log(" ", line));

  trace.length = 0;
  dispatchDomEvent(iconSpan, "click");
  console.log("\nSecond click (notice step 3 `{ once: true }` did not re-run):");
  trace.forEach((line) => console.log(" ", line));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. DOM Traversal & `closest()`       (See 3.04-dom-manipulation-and-traversal.js)
//   2. Compositor Thread & Scroll Perf   (See 3.01 & 3.03)
//   3. `this` Binding in Event Handlers  (See 1.19-arrow-functions-vs-normal-functions.js & 1.20-the-this-keyword.js)
//   4. AbortController Cleanup           (See 2.09-abortcontroller-request-cancellation-and-race-conditions.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Suppose an element `<button>` has a non-capture click listener added first,
//     and a `{ capture: true }` click listener added second. Clicking `<button>`
//     directly runs them in what order?
//     -> Registration order (non-capture first, capture second), because at
//        AT_TARGET listeners run in the order they were added!
//
// Q2: Why does `e.currentTarget` become `null` inside `setTimeout(() => console.log(e.currentTarget), 0)`?
//     -> The browser resets `currentTarget` after each listener returns.
//
// Q3: Does `e.stopPropagation()` prevent a second listener attached to the SAME
//     element from firing?
//     -> NO! Only `e.stopImmediatePropagation()` stops sibling listeners on the
//        same element.
//
// Q4: Why does `{ passive: true }` eliminate scroll jank on mobile touch events?
//     -> It tells the Compositor Thread JS won't call `preventDefault()`, so
//        scrolling starts immediately without waiting on the Main Thread.
//
// Q5 (Coding Challenge): Given a parent node with a delegated handler and a
//     clicked child node, write `findDelegatedTarget(target, currentTarget, matcherFn)`
//     that walks up until `currentTarget` (inclusive) and returns the match or `null`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function findDelegatedTarget(target, currentTarget, matcherFn) {
    let curr = target;
    while (curr) {
      if (matcherFn(curr)) return curr;
      if (curr === currentTarget) break;
      curr = curr.parent;
    }
    return null;
  }

  const ul = { name: "ul", parent: { name: "div.item", parent: null } };
  const li = { name: "li.item", parent: ul };
  const span = { name: "span", parent: li };

  console.log("Match inside ul:", findDelegatedTarget(span, ul, (n) => n.name.endsWith(".item"))?.name); // li.item
  console.log("No match before ul boundary:", findDelegatedTarget(span, ul, (n) => n.name === "div.item")); // null
}
