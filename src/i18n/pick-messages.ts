type Tree = { [key: string]: unknown };

/**
 * Some of the messages: whole namespaces (`careers`) or parts of one
 * (`subscription.pay`), kept at their place in the tree so the components'
 * keys still resolve. A path that does not exist is left out.
 */
export function pickMessages(messages: Tree, paths: readonly string[]): Tree {
  const out: Tree = {};
  for (const path of paths) {
    const keys = path.split(".");
    let from: unknown = messages;
    for (const key of keys) from = from && typeof from === "object" ? (from as Tree)[key] : undefined;
    if (from === undefined) continue;
    let to = out;
    for (const key of keys.slice(0, -1)) {
      if (!to[key] || typeof to[key] !== "object") to[key] = {};
      to = to[key] as Tree;
    }
    to[keys[keys.length - 1]] = from;
  }
  return out;
}
