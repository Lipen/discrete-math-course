/* Svelte action: toggle a boolean HTML attribute regardless of custom element upgrade order. */

export function toggleDisplay(node: Element, value: boolean) {
  node.toggleAttribute("display", value);
  return {
    update(next: boolean) {
      node.toggleAttribute("display", next);
    },
  };
}
