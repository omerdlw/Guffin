/**
 * Entrance writes, batched: everything a stage decides during an observer
 * callback lands in one write phase, once per frame. A later write to the same
 * node and property wins; style properties go before attributes, so a cue is
 * in place when the attribute that starts the animation flips.
 */
export interface Writes {
  set(node: Element, prop: string, value: string): void;
  mark(node: Element, attr: string): void;
  pending(): number;
}

export function createWrites(
  schedule: (flush: () => void) => void,
): Writes {
  let styles = new Map<Element, Map<string, string>>();
  let marks = new Map<Element, Set<string>>();
  let queued = false;

  const flush = () => {
    queued = false;
    const doing = styles;
    const flipping = marks;
    styles = new Map();
    marks = new Map();
    for (const [node, props] of doing) {
      const style = (node as HTMLElement).style;
      for (const [prop, value] of props) style.setProperty(prop, value);
    }
    for (const [node, attrs] of flipping)
      for (const attr of attrs) node.setAttribute(attr, "");
  };

  const request = () => {
    if (queued) return;
    queued = true;
    schedule(flush);
  };

  return {
    set(node, prop, value) {
      let props = styles.get(node);
      if (!props) styles.set(node, (props = new Map()));
      props.set(prop, value);
      request();
    },
    mark(node, attr) {
      let attrs = marks.get(node);
      if (!attrs) marks.set(node, (attrs = new Set()));
      attrs.add(attr);
      request();
    },
    pending() {
      let count = 0;
      for (const props of styles.values()) count += props.size;
      for (const attrs of marks.values()) count += attrs.size;
      return count;
    },
  };
}
