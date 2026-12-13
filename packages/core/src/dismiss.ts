import { createLayerStack, type Layer, type LayerStack } from "./layer-stack.ts";

interface DocumentLayers {
  stack: LayerStack<Layer>;
  /** The top layer when the last press started, for a dialog's backdrop click. */
  pressedTop: Layer | undefined;
}

const documents = new WeakMap<Document, DocumentLayers>();

/**
 * Puts a layer on the document's stack and returns its removal. One keydown and one pointerdown
 * listener per document serve every layer: Escape and a press outside reach only the top one.
 */
export function mountLayer(doc: Document, layer: Layer): () => void {
  const layers = layersOf(doc);
  layers.stack.push(layer);
  return () => layers.stack.remove(layer);
}

/** The layer that was on top when the current press started. */
export function pressedLayer(doc: Document): Layer | undefined {
  return documents.get(doc)?.pressedTop;
}

/** Whether a layer is the top one of its document. */
export function isTopLayer(doc: Document, layer: Layer): boolean {
  return documents.get(doc)?.stack.top() === layer;
}

function layersOf(doc: Document): DocumentLayers {
  let layers = documents.get(doc);
  if (layers) return layers;
  const created: DocumentLayers = { stack: createLayerStack(), pressedTop: undefined };
  layers = created;
  documents.set(doc, created);
  doc.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
    const layer = created.stack.escape();
    if (!layer) return;
    // Cancelling the key also stops the browser's own close request for dialogs and popovers,
    // so only the top layer reacts, even a tooltip over a dialog.
    event.preventDefault();
    if (layer.closeOnEscape) layer.dismiss("escape");
  });
  doc.addEventListener(
    "pointerdown",
    (event) => {
      created.pressedTop = created.stack.top();
      for (const layer of created.stack.outside(event.target)) layer.dismiss("outside");
    },
    true,
  );
  return created;
}
