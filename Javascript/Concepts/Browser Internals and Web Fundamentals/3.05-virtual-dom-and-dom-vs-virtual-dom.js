/**
 * ============================================================================
 * 3.5 Virtual DOM and DOM vs Virtual DOM — Complete Deep Explanation
 * ============================================================================
 *
 * Modern UI frameworks rarely force you to call `document.createElement` and
 * track dozens of manual DOM mutations by hand. Instead, they let you write UI
 * declaratively (`UI = f(state)`), powered under the hood by either a Virtual
 * DOM (React, Vue) or Fine-Grained Reactivity (Solid, Svelte 5, Angular Signals).
 *
 * We will break this topic into 6 core concepts:
 *   1. What Is the Virtual DOM (VNodes) & Why Declarative UI Needed It
 *   2. The Crucial Performance Myth ("Is VDOM Faster Than the Real DOM?")
 *   3. O(n) Reconciliation Heuristics (Diffing Without O(n^3) Tree-Edit Cost)
 *   4. Keyed vs Unkeyed List Diffing (Why Array Index Keys Break State)
 *   5. Stack Reconciler vs React Fiber (Render Phase vs Commit Phase)
 *   6. Real DOM vs Virtual DOM vs Fine-Grained Signals
 *
 * Followed by:
 *   7. Putting Everything Together (Minimal VDOM `h()` + Keyed/Unkeyed Diff Engine)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.05-virtual-dom-and-dom-vs-virtual-dom.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: What Is the Virtual DOM? (VNodes & Declarative `UI = f(state)`)
// ============================================================================
// A Virtual DOM node (VNode) is just a plain, lightweight JavaScript object
// describing what a DOM node *should* look like:
//
//   Real DOM `<div>` (C++ Object)     Virtual DOM Node (Plain JS Object)
//   +---------------------------+     +---------------------------------+
//   | ~300+ properties/methods  |     | {                               |
//   | CSSOM/Layout hooks        | vs  |   type: "div",                  |
//   | Live event target table   |     |   props: { className: "card" }, |
//   | Expensive to create/clone |     |   children: [ ... ]             |
//   +---------------------------+     | }                               |
//                                     +---------------------------------+
//
// How the VDOM Update Cycle Works:
//   1. State changes (`setCount(c + 1)`).
//   2. Framework re-runs component render functions to build a NEW VDOM tree.
//   3. Reconciler diffs `prevVDOM` vs `nextVDOM` in pure JS memory.
//   4. Reconciler produces a minimal list of real-DOM patches and commits them
//      in a single batch!
//
// Bonus Benefit — Cross-Platform Target Independence:
//   Because VNodes are just JS objects, the reconciler can emit patches for
//   Browser DOM, React Native (iOS/Android views), `<canvas>`, or HTML strings
//   for Server-Side Rendering (SSR).

console.log("=== CONCEPT 1: Creating Lightweight VNode Trees ===");
{
  function createVNode(type, props = {}, ...children) {
    return {
      type,
      props: props || {},
      children: children.flat().map((child) =>
        typeof child === "string" || typeof child === "number"
          ? { type: "TEXT", props: { nodeValue: String(child) }, children: [] }
          : child
      ),
    };
  }

  const cardVNode = createVNode(
    "div",
    { className: "profile-card" },
    createVNode("h3", {}, "Rishabh"),
    createVNode("span", { className: "badge" }, "Online")
  );
  console.log(JSON.stringify(cardVNode, null, 2));
}

// ============================================================================
// CONCEPT 2: The Biggest Myth ("Is Virtual DOM Faster Than Real DOM?")
// ============================================================================
// Interview Trap Question: "Why is React faster than the real DOM?"
//
// Honest Engineering Answer:
//   **It is NOT inherently faster than surgical real-DOM updates!**
//   Every VDOM update STILL ends up mutating the real DOM — AND pays extra
//   CPU + GC memory cost to allocate new VNodes and diff two JS trees!
//
//   Why did VDOM win anyway?
//   - Hand-written imperative DOM code scales poorly: one missed `removeChild`
//     or stale attribute creates UI desync bugs.
//   - Replacing `container.innerHTML = ...` on every state change destroys
//     focus, scroll, `<input>` text, and forces full subtree re-parsing.
//   - VDOM makes **coarse-grained declarative re-renders** ("just describe the
//     whole UI from state") *fast enough* by avoiding unnecessary real-DOM work.

console.log("\n=== CONCEPT 2: Surgical DOM vs InnerHTML Wipe vs VDOM ===");
{
  const approaches = [
    { approach: "Surgical Real DOM", jsOverhead: "Zero", domOps: "Minimal", maintainability: "Hard at scale" },
    { approach: "Naive innerHTML replace", jsOverhead: "Low", domOps: "Destroys entire subtree", maintainability: "Breaks focus/state" },
    { approach: "Virtual DOM Diffing", jsOverhead: "Medium (VNodes + diff)", domOps: "Minimal batched patches", maintainability: "High (UI = f(state))" },
  ];
  console.table(approaches);
}

// ============================================================================
// CONCEPT 3: O(n) Reconciliation Heuristics
// ============================================================================
// Classic academic tree-edit distance algorithms run in O(n^3) time — for
// 1,000 nodes that is ~1,000,000,000 operations (completely unusable at 60fps).
//
// React/Vue reduce diffing to **O(n)** using two pragmatic assumptions:
//   1. Different element types produce different subtrees:
//      - `<div>...</div>` -> `<span>...</span>`
//      - Reconciler immediately unmounts the old `<div>` subtree (destroying
//        component state!) and mounts a brand-new `<span>` subtree.
//   2. Same element type -> Update in place:
//      - Keep the exact underlying real DOM node!
//      - Patch only changed props/attributes, then recursively diff children.
//   3. Developer-supplied `key` hints identify which sibling elements stayed the
//      same across reorders, insertions, or deletions.

console.log("\n=== CONCEPT 3: Type-Change Unmount vs Same-Type Patch ===");
{
  function inspectTypeRule(oldType, newType) {
    if (oldType !== newType) {
      return `Type changed (${oldType} -> ${newType}): DESTROY old DOM & state, MOUNT new subtree.`;
    }
    return `Same type (${oldType}): KEEP existing DOM node & state, patch changed props only.`;
  }

  console.log(inspectTypeRule("div", "section"));
  console.log(inspectTypeRule("button", "button"));
}

// ============================================================================
// CONCEPT 4: Keyed vs Unkeyed List Diffing (Why Index Keys Break State)
// ============================================================================
// Suppose you prepend `"Zero"` to `["Alpha", "Beta"]` -> `["Zero", "Alpha", "Beta"]`.
//
//   WITHOUT keys (or with `key={index}`):
//     index 0: "Alpha" -> "Zero"   (mutated!)
//     index 1: "Beta"  -> "Alpha"  (mutated!)
//     index 2: (none)  -> "Beta"   (inserted!)
//     -> 3 DOM mutations! Worse: if index 0 had an uncontrolled `<input>` or CSS
//        animation, `"Zero"` inherits `"Alpha"`'s DOM state!
//
//   WITH stable unique keys (`key={item.id}`):
//     key="z" -> NEW! Insert once before key="a"
//     key="a" -> UNCHANGED! Reuse existing DOM node & state
//     key="b" -> UNCHANGED! Reuse existing DOM node & state
//     -> 1 surgical insert, zero state corruption!
//
//   Never use `Math.random()` as a `key` either: a new key every render forces
//   unmount + remount of every row on every state update!

console.log("\n=== CONCEPT 4: Index-Key State Corruption Demo ===");
{
  const beforeDomNodes = [
    { key: 0, label: "Alpha", uncontrolledInputText: "user typed note for Alpha" },
    { key: 1, label: "Beta", uncontrolledInputText: "" },
  ];

  // Prepending "Zero" using array index as key:
  const afterLabels = ["Zero", "Alpha", "Beta"];
  const afterWithIndexKeys = afterLabels.map((label, idx) => ({
    key: idx,
    label,
    inheritedInputText: beforeDomNodes[idx]?.uncontrolledInputText ?? "",
  }));

  console.log("BUG with index keys (Zero stole Alpha's input text!):", afterWithIndexKeys);
}

// ============================================================================
// CONCEPT 5: Stack Reconciler vs React Fiber (Incremental Rendering)
// ============================================================================
// Legacy Stack Reconciler (React <= 15):
//   - Diffed the entire VDOM tree via synchronous recursion on the JS Call Stack.
//   - Could NOT pause mid-tree. A 100ms diff froze typing and animations!
//
// Fiber Architecture (React 16+):
//   - Turns each component/VNode unit into a heap-allocated **Fiber node**
//     linked via `child`, `sibling`, and `return` (parent) pointers.
//   - Splits work into two phases:
//       1. **Render / Reconciliation Phase (Interruptible & Asynchronous)**:
//          Walks fibers in a work loop; checks `shouldYield()` every ~5ms so
//          high-priority user typing or browser paint frames never freeze.
//       2. **Commit Phase (Synchronous & Atomic)**:
//          Applies all collected DOM mutations in one uninterrupted pass so
//          the user never sees a half-rendered UI.

console.log("\n=== CONCEPT 5: Time-Sliced Fiber Work Loop Simulation ===");
{
  function runFiberWorkLoop(fiberTasks, sliceBudgetMs = 5) {
    const log = [];
    let index = 0;
    let frame = 1;

    while (index < fiberTasks.length) {
      let spent = 0;
      const batch = [];
      while (index < fiberTasks.length && spent + fiberTasks[index].costMs <= sliceBudgetMs) {
        spent += fiberTasks[index].costMs;
        batch.push(fiberTasks[index].name);
        index++;
      }
      if (batch.length === 0) {
        // Ensure forward progress even for a task > sliceBudgetMs
        batch.push(fiberTasks[index].name);
        spent += fiberTasks[index].costMs;
        index++;
      }
      log.push({ frame: frame++, processedFibers: batch, spentMs: spent, yieldedToBrowser: index < fiberTasks.length });
    }
    return log;
  }

  const work = [
    { name: "Header", costMs: 2 },
    { name: "Sidebar", costMs: 3 },
    { name: "ChartA", costMs: 4 },
    { name: "DataTable", costMs: 5 },
  ];
  console.table(runFiberWorkLoop(work, 5));
}

// ============================================================================
// CONCEPT 6: Real DOM vs Virtual DOM vs Fine-Grained Reactivity (Signals)
// ============================================================================
//   +------------------------+--------------------+--------------------+--------------------+
//   | Dimension              | Direct Real DOM    | Virtual DOM (React)| Signals (Solid/S5) |
//   +------------------------+--------------------+--------------------+--------------------+
//   | Update Granularity     | Manual/imperative  | Component subtree  | Single text/attr   |
//   | Diffing Overhead       | None               | VNode alloc + diff | None (direct graph)|
//   | Memory Footprint       | Baseline DOM       | DOM + VDOM + Fiber | DOM + Signal graph |
//   | Mental Model           | Imperative         | Re-run fn on state | Reactive bindings  |
//   +------------------------+--------------------+--------------------+--------------------+

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Full runnable VDOM builder (`h`) and O(n) diff engine comparing unkeyed vs
// keyed list reconciliation and producing real-DOM patch instructions.
//
//   +-------------------------+-----------------------------------------------+
//   | Concept                 | Implemented in Diff Engine Below              |
//   +-------------------------+-----------------------------------------------+
//   | VNode tree (`h`)        | `{ type, props, children }`                   |
//   | O(n) Type Heuristic     | Different `type` -> `REPLACE`                 |
//   | Prop & Text Patching    | `SET_PROP` and `UPDATE_TEXT`                  |
//   | Keyed List Diffing      | Map by `key` -> 1 insert vs N mutations       |
//   +-------------------------+-----------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function h(type, props = {}, ...children) {
    return {
      type,
      props: props || {},
      children: children.flat().map((c) =>
        typeof c === "string" || typeof c === "number"
          ? { type: "TEXT", props: { nodeValue: String(c) }, children: [] }
          : c
      ),
    };
  }

  function diffVDOM(oldNode, newNode, path = "root", patches = []) {
    if (!oldNode && newNode) {
      patches.push({ op: "CREATE", path, type: newNode.type, key: newNode.props.key ?? null });
      return patches;
    }
    if (oldNode && !newNode) {
      patches.push({ op: "REMOVE", path, type: oldNode.type, key: oldNode.props.key ?? null });
      return patches;
    }
    if (oldNode.type !== newNode.type) {
      patches.push({ op: "REPLACE", path, from: oldNode.type, to: newNode.type });
      return patches;
    }
    if (oldNode.type === "TEXT") {
      if (oldNode.props.nodeValue !== newNode.props.nodeValue) {
        patches.push({
          op: "UPDATE_TEXT",
          path,
          from: oldNode.props.nodeValue,
          to: newNode.props.nodeValue,
        });
      }
      return patches;
    }

    const allKeys = new Set([...Object.keys(oldNode.props), ...Object.keys(newNode.props)]);
    for (const k of allKeys) {
      if (k === "key") continue;
      if (oldNode.props[k] !== newNode.props[k]) {
        patches.push({ op: "SET_PROP", path, prop: k, from: oldNode.props[k], to: newNode.props[k] });
      }
    }

    const hasKeys = newNode.children.some((c) => c.props?.key != null);
    if (hasKeys) {
      const oldByKey = new Map();
      oldNode.children.forEach((c, idx) => oldByKey.set(c.props?.key ?? `__idx_${idx}`, c));

      const seenKeys = new Set();
      newNode.children.forEach((newChild, newIdx) => {
        const k = newChild.props?.key ?? `__idx_${newIdx}`;
        seenKeys.add(k);
        const matchedOld = oldByKey.get(k);
        if (!matchedOld) {
          patches.push({ op: "INSERT_KEYED", path: `${path}[key=${k}]`, newIdx });
        } else {
          diffVDOM(matchedOld, newChild, `${path}[key=${k}]`, patches);
        }
      });

      for (const [k] of oldByKey.entries()) {
        if (!seenKeys.has(k)) {
          patches.push({ op: "REMOVE_KEYED", path: `${path}[key=${k}]` });
        }
      }
    } else {
      const maxLen = Math.max(oldNode.children.length, newNode.children.length);
      for (let i = 0; i < maxLen; i++) {
        diffVDOM(oldNode.children[i], newNode.children[i], `${path}.${i}`, patches);
      }
    }

    return patches;
  }

  const oldUnkeyed = h("ul", {}, h("li", {}, "Alpha"), h("li", {}, "Beta"));
  const newUnkeyed = h("ul", {}, h("li", {}, "Zero"), h("li", {}, "Alpha"), h("li", {}, "Beta"));
  console.log("Unkeyed prepend patches (3 mutations):");
  console.table(diffVDOM(oldUnkeyed, newUnkeyed));

  const oldKeyed = h("ul", {}, h("li", { key: "a" }, "Alpha"), h("li", { key: "b" }, "Beta"));
  const newKeyed = h("ul", {}, h("li", { key: "z" }, "Zero"), h("li", { key: "a" }, "Alpha"), h("li", { key: "b" }, "Beta"));
  console.log("\nKeyed prepend patches (1 surgical insert):");
  console.table(diffVDOM(oldKeyed, newKeyed));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Real DOM Manipulation & Batching (See 3.04-dom-manipulation-and-traversal.js)
//   2. Reflow, Repaint & Compositing    (See 3.03-reflow-repaint-and-compositing.js)
//   3. Events & Synthetic Delegation    (See 3.06-events-bubbling-capturing-delegation-propagation.js)
//   4. Event Loop & Scheduling          (See 2.02-runtime-model-call-stack-web-apis-queues-event-loop.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Is the Virtual DOM inherently faster than direct real DOM manipulation?
//     -> No. VDOM adds JS allocation + diffing overhead; it makes declarative
//        tree updates fast enough without manual surgical DOM bookkeeping.
//
// Q2: What two heuristics bring VDOM diffing down from O(n^3) to O(n)?
//     -> (1) Different element types replace the whole subtree; (2) `key` props
//        identify stable sibling instances across reorders/inserts/removals.
//
// Q3: Why is `key={Math.random()}` catastrophic for performance and state?
//     -> Every render generates new keys, causing every row to unmount and
//        remount from scratch (wiping input values, focus, and animations).
//
// Q4: Which React Fiber phase can pause/yield to the browser, and which cannot?
//     -> Render/Reconciliation phase is interruptible; Commit phase is
//        synchronous and atomic.
//
// Q5 (Coding Challenge): Given a VNode tree, write `countVNodes(vnode)` to count
//     the total number of virtual nodes (including TEXT nodes).

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function countVNodes(vnode) {
    if (!vnode) return 0;
    return 1 + (vnode.children || []).reduce((sum, c) => sum + countVNodes(c), 0);
  }

  const tree = {
    type: "ul",
    children: [
      { type: "li", children: [{ type: "TEXT", children: [] }] },
      { type: "li", children: [{ type: "TEXT", children: [] }] },
    ],
  };
  console.log("Total VNodes in tree (1 ul + 2 li + 2 TEXT):", countVNodes(tree)); // 5
}
