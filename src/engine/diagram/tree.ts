/** A mind map as data: one root and its branches. Every change returns a new tree, so undo is a list of trees. */
export interface Topic {
  id: string;
  text: string;
  children: Topic[];
  /** Its branches are hidden. */
  folded?: boolean;
}

/** Enough for any map a person can read, and small enough to lay out on each key. */
export const MOST_TOPICS = 2000;
export const MOST_DEPTH = 24;
export const MOST_TEXT = 500;

let next = 0;
export const newTopic = (text = "", children: Topic[] = []): Topic => ({ id: `t${Date.now().toString(36)}-${(next++).toString(36)}`, text, children });

export const walk = (topic: Topic, visit: (topic: Topic, parent: Topic | null, depth: number) => void, parent: Topic | null = null, depth = 0) => {
  visit(topic, parent, depth);
  for (const child of topic.children) walk(child, visit, topic, depth + 1);
};

export const countTopics = (root: Topic) => {
  let count = 0;
  walk(root, () => count++);
  return count;
};

export function find(root: Topic, id: string): { topic: Topic; parent: Topic | null; depth: number } | null {
  let found: { topic: Topic; parent: Topic | null; depth: number } | null = null;
  walk(root, (topic, parent, depth) => {
    if (topic.id === id) found = { topic, parent, depth };
  });
  return found;
}

/** A copy of the tree with one topic replaced, or removed when `change` gives null. */
export function update(root: Topic, id: string, change: (topic: Topic) => Topic | null): Topic {
  const visit = (topic: Topic): Topic | null => {
    if (topic.id === id) return change(topic);
    let changed = false;
    const children = topic.children.flatMap((child) => {
      const after = visit(child);
      if (after !== child) changed = true;
      return after ? [after] : [];
    });
    return changed ? { ...topic, children } : topic;
  };
  return visit(root) ?? root;
}

const fits = (root: Topic, depth: number) => depth < MOST_DEPTH && countTopics(root) < MOST_TOPICS;

export function addChild(root: Topic, id: string, topic: Topic): Topic {
  const at = find(root, id);
  if (!at || !fits(root, at.depth + 1)) return root;
  return update(root, id, (parent) => ({ ...parent, folded: false, children: [...parent.children, topic] }));
}

/** After the topic, among its brothers and sisters. The root has none, so it gets a child. */
export function addSibling(root: Topic, id: string, topic: Topic): Topic {
  const at = find(root, id);
  if (!at) return root;
  if (!at.parent) return addChild(root, id, topic);
  if (!fits(root, at.depth)) return root;
  return update(root, at.parent.id, (parent) => {
    const children = [...parent.children];
    children.splice(children.findIndex((child) => child.id === id) + 1, 0, topic);
    return { ...parent, children };
  });
}

export const remove = (root: Topic, id: string) => (id === root.id ? root : update(root, id, () => null));

/** Up or down among its brothers and sisters. */
export function move(root: Topic, id: string, by: -1 | 1): Topic {
  const parent = find(root, id)?.parent;
  if (!parent) return root;
  const from = parent.children.findIndex((child) => child.id === id);
  const to = from + by;
  if (to < 0 || to >= parent.children.length) return root;
  return update(root, parent.id, (topic) => {
    const children = [...topic.children];
    [children[from], children[to]] = [children[to], children[from]];
    return { ...topic, children };
  });
}

/** Whatever was stored or opened, as a tree within the limits. Null when it is not one. */
export function cleanTree(value: unknown): Topic | null {
  let count = 0;
  const seen = new Set<string>();
  const clean = (one: unknown, depth: number): Topic | null => {
    if (!one || typeof one !== "object" || depth > MOST_DEPTH || count >= MOST_TOPICS) return null;
    const { id, text, children, folded } = one as Partial<Topic>;
    if (typeof text !== "string") return null;
    count++;
    const usable = typeof id === "string" && !seen.has(id) ? id : newTopic().id;
    seen.add(usable);
    return {
      id: usable,
      text: text.slice(0, MOST_TEXT),
      children: (Array.isArray(children) ? children : []).flatMap((child) => clean(child, depth + 1) ?? []),
      ...(folded === true ? { folded: true } : {}),
    };
  };
  return clean(value, 0);
}
