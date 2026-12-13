import type { ScreenDocument } from "@design-bedrock/specs";
import { SCREENS } from "./screens.ts";
import type { ThemeDoc } from "./theme-doc.ts";

const MAX_HISTORY = 100;

/** The screen the composer starts with when nothing was saved or linked. */
export const FIRST_SCREEN: ScreenDocument = SCREENS[0]?.doc ?? {
  version: 1,
  root: { component: "button", children: ["Button"] },
};

export interface StudioState {
  doc: ThemeDoc;
  /** The screen the composer edits. */
  screen: ScreenDocument;
  canUndo: boolean;
  canRedo: boolean;
}

type Snapshot = { doc: ThemeDoc; screen: ScreenDocument };

/**
 * The theme document, the screen document and one history for both, so Undo takes back the last
 * change wherever it was made. A drag on a slider is one step: changes that carry the same
 * `gesture` key replace the newest entry instead of adding one.
 */
export class ThemeStore {
  #past: Snapshot[] = [];
  #future: Snapshot[] = [];
  #now: Snapshot;
  #gesture: string | null = null;
  #state: StudioState;
  #listeners = new Set<() => void>();

  constructor(doc: ThemeDoc, screen: ScreenDocument = FIRST_SCREEN) {
    this.#now = { doc, screen };
    this.#state = this.#snapshot();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  getState = (): StudioState => this.#state;

  /** Changes the theme. `gesture` groups continuous changes, such as one drag, into one undo step. */
  update(change: (doc: ThemeDoc) => ThemeDoc, gesture?: string): void {
    const doc = change(this.#now.doc);
    if (doc !== this.#now.doc) this.#apply({ ...this.#now, doc }, gesture);
  }

  /** Changes the screen; typing in one field is one step when it carries a gesture key. */
  updateScreen(change: (screen: ScreenDocument) => ScreenDocument, gesture?: string): void {
    const screen = change(this.#now.screen);
    if (screen !== this.#now.screen) this.#apply({ ...this.#now, screen }, gesture);
  }

  /** Ends a gesture, so the next change starts a new undo step. */
  endGesture(): void {
    this.#gesture = null;
  }

  /** Replaces the theme, and the screen when given, and clears the history, as a link does. */
  reset(doc: ThemeDoc, screen?: ScreenDocument): void {
    this.#past = [];
    this.#future = [];
    this.#gesture = null;
    this.#set({ doc, screen: screen ?? this.#now.screen });
  }

  undo(): void {
    const previous = this.#past.pop();
    if (!previous) return;
    this.#future.push(this.#now);
    this.#gesture = null;
    this.#set(previous);
  }

  redo(): void {
    const next = this.#future.pop();
    if (!next) return;
    this.#past.push(this.#now);
    this.#gesture = null;
    this.#set(next);
  }

  #apply(next: Snapshot, gesture: string | undefined): void {
    if (gesture === undefined || gesture !== this.#gesture) {
      this.#past.push(this.#now);
      if (this.#past.length > MAX_HISTORY) this.#past.shift();
    }
    this.#gesture = gesture ?? null;
    this.#future = [];
    this.#set(next);
  }

  #set(next: Snapshot): void {
    this.#now = next;
    this.#state = this.#snapshot();
    for (const listener of this.#listeners) listener();
  }

  #snapshot(): StudioState {
    return {
      doc: this.#now.doc,
      screen: this.#now.screen,
      canUndo: this.#past.length > 0,
      canRedo: this.#future.length > 0,
    };
  }
}
