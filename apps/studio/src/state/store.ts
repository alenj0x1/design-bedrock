import type { ThemeDoc } from "./theme-doc.ts";

const MAX_HISTORY = 100;

export interface StudioState {
  doc: ThemeDoc;
  canUndo: boolean;
  canRedo: boolean;
}

/**
 * The theme document and its history. A drag on a slider is one step: changes that carry the same
 * `gesture` key replace the newest entry instead of adding one.
 */
export class ThemeStore {
  #past: ThemeDoc[] = [];
  #future: ThemeDoc[] = [];
  #doc: ThemeDoc;
  #gesture: string | null = null;
  #state: StudioState;
  #listeners = new Set<() => void>();

  constructor(doc: ThemeDoc) {
    this.#doc = doc;
    this.#state = this.#snapshot();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  getState = (): StudioState => this.#state;

  /** Applies a change. `gesture` groups continuous changes, such as one drag, into one undo step. */
  update(change: (doc: ThemeDoc) => ThemeDoc, gesture?: string): void {
    const next = change(this.#doc);
    if (next === this.#doc) return;
    if (gesture === undefined || gesture !== this.#gesture) {
      this.#past.push(this.#doc);
      if (this.#past.length > MAX_HISTORY) this.#past.shift();
    }
    this.#gesture = gesture ?? null;
    this.#future = [];
    this.#set(next);
  }

  /** Ends a gesture, so the next change starts a new undo step. */
  endGesture(): void {
    this.#gesture = null;
  }

  /** Replaces the document and the history, as opening a link or a file does. */
  reset(doc: ThemeDoc): void {
    this.#past = [];
    this.#future = [];
    this.#gesture = null;
    this.#set(doc);
  }

  undo(): void {
    const previous = this.#past.pop();
    if (!previous) return;
    this.#future.push(this.#doc);
    this.#gesture = null;
    this.#set(previous);
  }

  redo(): void {
    const next = this.#future.pop();
    if (!next) return;
    this.#past.push(this.#doc);
    this.#gesture = null;
    this.#set(next);
  }

  #set(doc: ThemeDoc): void {
    this.#doc = doc;
    this.#state = this.#snapshot();
    for (const listener of this.#listeners) listener();
  }

  #snapshot(): StudioState {
    return { doc: this.#doc, canUndo: this.#past.length > 0, canRedo: this.#future.length > 0 };
  }
}
