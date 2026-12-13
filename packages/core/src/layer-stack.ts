export type DismissReason = "escape" | "outside";

/** Something open above the page that Escape or a press outside may close. */
export interface Layer {
  /** True when the node is inside the layer or its trigger. */
  contains(node: unknown): boolean;
  closeOnEscape: boolean;
  closeOnOutside: boolean;
  /** Tooltips: they never shield the layer below from a press outside. */
  transient?: boolean;
  dismiss(reason: DismissReason): void;
}

export interface LayerStack<L extends Layer> {
  /** Puts a layer on top (moving it there if it was already in the stack). */
  push(layer: L): void;
  remove(layer: L): void;
  top(): L | undefined;
  readonly size: number;
  /** The layer that receives Escape: the top one, whether or not it may close. */
  escape(): L | undefined;
  /**
   * The layers a press on `node` closes: the top one only, when the node is outside it and it
   * closes on outside presses. Transient layers on top close too and let the press reach the
   * layer below them.
   */
  outside(node: unknown): L[];
}

/** The open layers in the order they opened: Escape and outside presses affect only the top. */
export function createLayerStack<L extends Layer>(): LayerStack<L> {
  const layers: L[] = [];
  const stack: LayerStack<L> = {
    push(layer) {
      stack.remove(layer);
      layers.push(layer);
    },
    remove(layer) {
      const index = layers.indexOf(layer);
      if (index >= 0) layers.splice(index, 1);
    },
    top: () => layers.at(-1),
    get size() {
      return layers.length;
    },
    escape: () => layers.at(-1),
    outside(node) {
      const closing: L[] = [];
      for (let i = layers.length - 1; i >= 0; i--) {
        const layer = layers[i] as L;
        if (layer.contains(node)) break;
        if (!layer.transient) {
          if (layer.closeOnOutside) closing.push(layer);
          break;
        }
        closing.push(layer);
      }
      return closing;
    },
  };
  return stack;
}
