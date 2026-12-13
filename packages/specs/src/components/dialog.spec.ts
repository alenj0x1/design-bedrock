import { defineSpec } from "../types.ts";

export const dialog = defineSpec({
  specVersion: 1,
  name: "dialog",
  title: "Dialog",
  status: "experimental",
  since: "0.2.0",
  category: "overlays",
  summary: "A window over the page for a short task or a decision: rename, confirm, edit.",
  description:
    "Use a dialog when the person must finish or dismiss something before going on. Modal by default: the page behind is dimmed and inert, and focus stays inside until it closes, then returns to the control that opened it. Keep it short; for long flows use a page. A confirmation of something destructive is an alertdialog without a close button, with Cancel and the action in its footer. Open it from any button with commandfor and command=show-modal.",
  references: [
    {
      title: "WAI-ARIA APG: Dialog (modal) pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/",
    },
    {
      title: "WAI-ARIA APG: Alert and message dialogs pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/",
    },
    {
      title: "HTML Standard: the dialog element",
      url: "https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element",
    },
  ],
  implementation: {
    vanilla: "element",
    native: ["dialog", "showModal", "closedby", "commandfor", "@starting-style"],
  },
  anatomy: [
    {
      part: "host",
      element: "bd-dialog",
      description:
        "The <bd-dialog> custom element that wires the behavior in vanilla pages. It draws nothing (display: contents).",
    },
    {
      part: "root",
      element: "dialog",
      role: "dialog",
      description:
        "The native <dialog>, shown with showModal() in the top layer, over a ::backdrop scrim.",
    },
    {
      part: "header",
      element: "header",
      description: "Title and close button, fixed at the top while the body scrolls.",
    },
    {
      part: "title",
      element: "h2",
      description: "Names the dialog through aria-labelledby.",
    },
    {
      part: "close",
      element: "button",
      when: "closeButton",
      description: "A ghost icon button with closeLabel as its name; it runs command=close.",
    },
    {
      part: "body",
      element: "div",
      description:
        "The content. The only part that scrolls when the dialog is taller than the screen.",
    },
    {
      part: "description",
      element: "p",
      when: "description",
      description: "First paragraph of the body, linked with aria-describedby.",
    },
    {
      part: "footer",
      element: "footer",
      when: "dialog-footer",
      description:
        "The actions, at the end of the row, fixed at the bottom while the body scrolls.",
    },
  ],
  content: { children: ["text", "component:*"] },
  options: {
    open: {
      type: "boolean",
      default: false,
      reflect: { attribute: "open" },
      description:
        "Shown when the page loads. The open attribute shows it in place; the script then reopens it as a modal.",
    },
    modal: {
      type: "boolean",
      default: true,
      reflect: { attribute: "data-bd-modal" },
      description:
        'Dims and blocks the page behind it. false writes data-bd-modal="false": a floating panel that leaves the page usable.',
    },
    closeOnEscape: {
      type: "boolean",
      default: true,
      themeable: true,
      reflect: { attribute: "closedby" },
      description: "Escape closes it. Turn it off only while a task must finish.",
    },
    closeOnOutsideClick: {
      type: "boolean",
      default: false,
      themeable: true,
      reflect: { attribute: "closedby" },
      description:
        "A click on the scrim, outside the dialog's box, closes it. Off by default, so a stray click never loses a form; an alertdialog ignores it.",
    },
    width: {
      type: "enum",
      values: ["sm", "md", "lg"],
      default: "md",
      reflect: { attribute: "data-bd-width" },
      description: "Widest it gets. On narrow screens it fills the width, minus a margin.",
      valueDescriptions: {
        sm: "24rem: confirmations.",
        md: "32rem: short forms.",
        lg: "48rem: longer content.",
      },
    },
    title: {
      type: "string",
      default: null,
      required: true,
      maxLength: 120,
      i18n: true,
      reflect: { element: true },
      description: "The heading that names the dialog.",
    },
    description: {
      type: "string",
      default: null,
      maxLength: 300,
      i18n: true,
      reflect: { element: true },
      description: "A sentence under the title, read with the name when the dialog opens.",
    },
    role: {
      type: "enum",
      values: ["dialog", "alertdialog"],
      default: "dialog",
      reflect: { attribute: "role" },
      description:
        "alertdialog for confirmations that interrupt: screen readers announce them at once.",
    },
    closeButton: {
      type: "boolean",
      default: true,
      reflect: { element: true },
      description: "Shows the close button in the header. Leave it out of alert dialogs.",
    },
    closeLabel: {
      type: "string",
      default: "Close",
      maxLength: 80,
      i18n: true,
      reflect: null,
      description: "Name of the close button for screen readers.",
    },
  },
  passthrough: ["id"],
  states: [
    {
      name: "open",
      expose: { attribute: "open" },
      description: "Shown. The open attribute is set by showModal() and removed by close().",
    },
    {
      name: "modal",
      expose: { pseudo: ":modal" },
      description: "Open as a modal: the page behind is inert and does not scroll.",
    },
  ],
  events: [
    {
      name: "open-change",
      detail: { open: "boolean", reason: "string" },
      description:
        "Opened or closed by the person: reason is trigger, escape, outside, close-button or programmatic.",
    },
    { name: "cancel", native: true, description: "Escape was pressed; cancel it to stay open." },
    { name: "close", native: true, description: "The dialog closed." },
  ],
  keyboard: [
    { keys: ["Escape"], action: "Closes the dialog, unless closeOnEscape is false." },
    {
      keys: ["Tab", "Shift+Tab"],
      action: "Moves between the controls inside; a modal keeps focus inside.",
      native: true,
    },
  ],
  aria: {
    role: "dialog (implicit), or alertdialog",
    name: "From the title, through aria-labelledby.",
    notes: [
      "The description is linked with aria-describedby.",
      "Focus goes inside when it opens and back to the control that opened it when it closes.",
      "A modal makes the page behind inert, so no aria-modal or aria-hidden is needed.",
    ],
  },
  tokens: [
    {
      name: "radius",
      type: "dimension",
      fallback: "surface.radius",
      description: "Corner radius.",
    },
    {
      name: "padding",
      type: "dimension",
      fallback: "surface.padding",
      description: "Inner spacing of the header, body and footer.",
    },
    { name: "bg", type: "color", fallback: "color.bg.overlay", description: "Background." },
    {
      name: "border-color",
      type: "color",
      fallback: "color.border.default",
      description: "The thin line around it; it replaces a drop shadow.",
    },
    {
      name: "scrim",
      type: "color",
      fallback: "color.bg.scrim",
      description: "The ::backdrop that dims the page behind a modal.",
    },
  ],
  motion: {
    transitions:
      "Fades in and grows from motion.scale.enter over duration.normal with easing.enter, and the scrim fades with it; it leaves over duration.fast with easing.exit. Durations follow --bd-motion-scale. The entry needs @starting-style and the exit transition-behavior: allow-discrete; where they are missing it appears or leaves at once.",
    reducedMotion: "It only fades: motion.scale.enter is 1.",
  },
  examples: [
    {
      id: "form",
      title: "Short form",
      tree: {
        component: "dialog",
        props: {
          id: "rename-project",
          open: true,
          title: "Rename project",
          description: "The new name shows everywhere the project appears.",
        },
        children: [
          {
            component: "field",
            props: { id: "project-name", label: "Name", value: "Q3 launch", required: true },
          },
          {
            component: "dialog-footer",
            children: [
              {
                component: "button",
                props: { commandfor: "rename-project", command: "close" },
                children: ["Cancel"],
              },
              {
                component: "button",
                props: { variant: "solid", tone: "accent" },
                children: ["Save name"],
              },
            ],
          },
        ],
      },
    },
    {
      id: "confirm",
      title: "Destructive confirmation",
      tree: {
        component: "dialog",
        props: {
          id: "delete-project",
          open: true,
          role: "alertdialog",
          width: "sm",
          closeButton: false,
          title: "Delete this project?",
          description: "Its pages and files are deleted for everyone. This cannot be undone.",
        },
        children: [
          {
            component: "dialog-footer",
            children: [
              {
                component: "button",
                props: { commandfor: "delete-project", command: "close" },
                children: ["Cancel"],
              },
              {
                component: "button",
                props: { variant: "solid", tone: "danger" },
                children: ["Delete project"],
              },
            ],
          },
        ],
      },
    },
    {
      id: "wide",
      title: "Wide, with one action",
      tree: {
        component: "dialog",
        props: { id: "release-notes", open: true, width: "lg", title: "What changed" },
        children: [
          "Menus open next to their button and stay on screen near the edges. Dialogs keep their header and actions in place while the content scrolls. Tooltips wait a moment before they appear and stay while the pointer moves onto them.",
          {
            component: "dialog-footer",
            children: [
              {
                component: "button",
                props: { commandfor: "release-notes", command: "close" },
                children: ["Close"],
              },
            ],
          },
        ],
      },
    },
    {
      id: "light-dismiss",
      title: "Closes on an outside click",
      tree: {
        component: "dialog",
        props: {
          id: "share-link",
          closeOnOutsideClick: true,
          width: "sm",
          title: "Share link",
          description: "Anyone with the link can view this page.",
        },
      },
    },
    {
      id: "non-modal",
      title: "Non-modal",
      tree: {
        component: "dialog",
        props: { id: "find-panel", modal: false, title: "Find in page" },
        children: ["The page stays usable while this panel is open."],
      },
    },
  ],
  lint: [
    {
      id: "dialog/alert-needs-actions",
      level: "error",
      message: "An alertdialog without a close button needs a footer with its actions.",
    },
    {
      id: "dialog/one-main-action",
      level: "warning",
      message: "More than one solid button in the footer: keep one main action.",
    },
    {
      id: "dialog/trigger-needs-command",
      level: "warning",
      message: "Open a dialog from a button with commandfor and command=show-modal.",
    },
  ],
});

export const dialogFooter = defineSpec({
  specVersion: 1,
  name: "dialog-footer",
  title: "Dialog footer",
  status: "experimental",
  since: "0.2.0",
  category: "overlays",
  partOf: { component: "dialog", part: "footer" },
  summary: "The row of actions at the bottom of a dialog.",
  description:
    "Put the dialog's buttons here: the main action last, so it sits at the end of the row. It stays in place while the body scrolls.",
  references: [
    {
      title: "WAI-ARIA APG: Dialog (modal) pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/",
    },
  ],
  implementation: { vanilla: "css", native: ["footer"] },
  anatomy: [
    {
      part: "root",
      element: "footer",
      description: "The .bd-dialog__footer row, placed after the dialog's body.",
    },
  ],
  content: { children: ["component:button"] },
  options: {},
  passthrough: [],
  states: [],
  events: [],
  keyboard: [],
  aria: {
    role: "none (a footer inside a dialog has no landmark role)",
    name: "None.",
    notes: ["The buttons keep their own names."],
  },
  tokens: [],
  motion: { transitions: "None of its own.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "actions",
      title: "Actions",
      tree: {
        component: "dialog-footer",
        children: [
          { component: "button", children: ["Cancel"] },
          { component: "button", props: { variant: "solid", tone: "accent" }, children: ["Save"] },
        ],
      },
    },
  ],
  lint: [],
});
