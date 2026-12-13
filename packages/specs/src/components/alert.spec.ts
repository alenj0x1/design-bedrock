import { defineSpec } from "../types.ts";

export const alert = defineSpec({
  specVersion: 1,
  name: "alert",
  title: "Alert",
  status: "experimental",
  since: "0.2.0",
  category: "display",
  summary: "An inline message about the page or a result: saved, failed, needs attention.",
  description:
    "Use an alert for a message that belongs in the flow of the page, next to what it is about: a form that failed, a plan about to expire, changes that were saved. It is not a dialog and does not take focus. Keep it short: a title that says what happened and, if needed, one or two sentences on what to do. For messages that come and go on their own, use a toast.",
  references: [
    {
      title: "WAI-ARIA APG: Alert pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/alert/",
    },
    {
      title: "WAI-ARIA 1.2: status role",
      url: "https://www.w3.org/TR/wai-aria-1.2/#status",
    },
    {
      title: "WCAG 2.2: 4.1.3 Status Messages",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html",
    },
  ],
  implementation: { vanilla: "css", native: ["div", "button"] },
  anatomy: [
    {
      part: "root",
      element: "div",
      role: "status | alert",
      description:
        "The box: the soft fill of its tone with a thin border. role=status or role=alert only when live is set.",
    },
    {
      part: "icon",
      element: "svg",
      when: "icon",
      description: "The tone's icon in the role's text color, decorative.",
    },
    {
      part: "body",
      element: "div",
      description: "Holds the title and the message.",
    },
    {
      part: "title",
      element: "p",
      when: "title",
      description: "What happened, in semibold.",
    },
    {
      part: "content",
      element: "div",
      when: "children",
      description: "The message: text, and buttons for what to do.",
    },
    {
      part: "dismiss",
      element: "button",
      when: "dismissible",
      description: "A small ghost icon button that closes the alert.",
    },
  ],
  content: { children: ["text", "component:button", "component:kbd", "component:badge"] },
  options: {
    tone: {
      type: "enum",
      values: ["info", "success", "warning", "danger", "neutral"],
      default: "info",
      reflect: { attribute: "data-bd-tone" },
      description: "What kind of message it is. Info uses the accent color.",
      valueDescriptions: {
        info: "Something to know, in the accent color.",
        success: "An action worked.",
        warning: "Something needs attention before it becomes a problem.",
        danger: "Something failed or is blocked.",
        neutral: "A note with no tone of its own.",
      },
    },
    title: {
      type: "string",
      default: null,
      maxLength: 120,
      i18n: true,
      reflect: null,
      description: "Short heading: what happened.",
    },
    icon: {
      type: "boolean",
      default: true,
      reflect: null,
      description:
        "Shows the tone's icon: info, check-circle, alert-triangle, alert-circle (info for neutral).",
    },
    live: {
      type: "enum",
      values: ["off", "polite", "assertive"],
      default: "off",
      reflect: null,
      description:
        "Whether screen readers announce the alert when it appears or changes. The region must be in the page before its text changes, or be added whole.",
      valueDescriptions: {
        off: "No role, nothing announced: a message that is there when the page loads, read in order like the rest.",
        polite:
          'role="status": announced when the reader is idle. Results of an action that do not block: saved, sent, 3 results.',
        assertive:
          'role="alert": announced at once, interrupting. Only for urgent problems the person must act on now, such as a failed payment or a lost connection. Never for messages that are there when the page loads.',
      },
    },
    dismissible: {
      type: "boolean",
      default: false,
      reflect: null,
      description:
        "Adds a close button. It fires bd-dismiss (onDismiss in React); in vanilla the alert is removed unless the event is cancelled.",
    },
    dismissLabel: {
      type: "string",
      default: "Dismiss",
      maxLength: 80,
      i18n: true,
      reflect: null,
      description: "Accessible name of the close button.",
    },
  },
  passthrough: ["id"],
  states: [],
  events: [
    {
      name: "dismiss",
      cancelable: true,
      description:
        "The close button was pressed. Fired on the alert; cancel it to keep the alert (vanilla removes it otherwise). Move focus somewhere sensible when the alert goes.",
    },
  ],
  keyboard: [{ keys: ["Enter", "Space"], action: "On the close button: dismisses.", native: true }],
  aria: {
    role: "none by default; status with live polite, alert with live assertive",
    name: "Not needed. The message is read as text.",
    notes: [
      "An alert never takes focus; a message that needs an answer is a dialog.",
      "role=alert interrupts: keep it for urgent problems, and never more than one at a time.",
      "Live regions announce changes, not what is already there: insert the whole alert, or change the text of one that is already in the page.",
      "The icon is decorative: the title or the text says the tone in words.",
    ],
  },
  tokens: [
    {
      name: "radius",
      type: "dimension",
      fallback: "radius.md",
      description: "Corner radius.",
    },
    {
      name: "padding",
      type: "dimension",
      fallback: "space.3",
      description: "Space inside the box.",
    },
    {
      name: "border-width",
      type: "dimension",
      fallback: "border-width.thin",
      description: "Width of the border in the role's border color.",
    },
    {
      name: "title-weight",
      type: "fontWeight",
      fallback: "font.weight.semibold",
      description: "Weight of the title.",
    },
  ],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "info",
      title: "Information",
      tree: {
        component: "alert",
        props: { title: "Scheduled maintenance" },
        children: ["The service will be read-only on Sunday from 02:00 to 03:00 UTC."],
      },
    },
    {
      id: "success",
      title: "Success, announced politely",
      tree: {
        component: "alert",
        props: { tone: "success", live: "polite", title: "Changes saved" },
      },
    },
    {
      id: "warning",
      title: "Warning",
      tree: {
        component: "alert",
        props: { tone: "warning", title: "Your trial ends in 3 days" },
        children: ["Add a payment method to keep your projects."],
      },
    },
    {
      id: "danger",
      title: "Error, announced at once",
      tree: {
        component: "alert",
        props: { tone: "danger", live: "assertive", title: "Payment failed" },
        children: ["Your card was declined. Try another card or contact your bank."],
      },
    },
    {
      id: "dismissible",
      title: "Dismissible",
      tree: {
        component: "alert",
        props: { tone: "neutral", dismissible: true },
        children: ["You can reorder columns by dragging their headers."],
      },
    },
    {
      id: "no-icon",
      title: "Without icon",
      tree: {
        component: "alert",
        props: { icon: false, title: "Read-only" },
        children: ["You are viewing an archived version."],
      },
    },
    {
      id: "with-action",
      title: "With an action",
      tree: {
        component: "alert",
        props: { tone: "warning", title: "Unsaved changes", dismissible: true },
        children: [
          "Your last edits are only on this device. ",
          { component: "button", props: { size: "sm" }, children: ["Save now"] },
        ],
      },
    },
  ],
  lint: [
    {
      id: "alert/assertive-on-load",
      level: "warning",
      message:
        'live="assertive" interrupts: keep it for urgent problems that appear while working.',
    },
    {
      id: "alert/says-the-tone",
      level: "warning",
      message:
        "The title or text must say what the color says: icon and tone alone are not enough.",
    },
  ],
});
