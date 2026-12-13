import { defineSpec } from "../types.ts";
import { ICON_NAMES } from "./icon.spec.ts";

export const field = defineSpec({
  specVersion: 1,
  name: "field",
  title: "Field",
  status: "experimental",
  since: "0.2.0",
  category: "forms",
  summary:
    "A labelled text input or multi-line text area, with its description, error and counter.",
  description:
    "Use a field for text people type: names, emails, passwords, search, messages. It always has a visible label; a placeholder is only an example and never replaces it. Hints go in description, which stays visible. For numbers, keep type text and set inputMode (numeric or decimal), so the browser does not change the value on scroll or drop leading zeros. Errors show after the person leaves the field and clear as soon as the value is fixed.",
  references: [
    {
      title: "WAI: Forms tutorial, labels and instructions",
      url: "https://www.w3.org/WAI/tutorials/forms/labels/",
    },
    {
      title: "HTML Standard: the input element",
      url: "https://html.spec.whatwg.org/multipage/input.html#the-input-element",
    },
    {
      title: "WCAG 2.2: 3.3.1 Error Identification",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html",
    },
    {
      title: "WCAG 2.2: 1.4.11 Non-text Contrast",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html",
    },
    {
      title: "GOV.UK Design System: Character count",
      url: "https://design-system.service.gov.uk/components/character-count/",
    },
  ],
  implementation: { vanilla: "css", native: ["input", "textarea", "label", "button"] },
  anatomy: [
    {
      part: "root",
      element: "div",
      description:
        "A grid: the label, then the control, then a row with the description or the error and the counter.",
    },
    {
      part: "label",
      element: "label",
      description: "Always visible, tied to the input with for.",
    },
    {
      part: "necessity",
      element: "span",
      when: "necessityIndicator",
      description:
        "Inside the label: (optional) on optional fields, (required) on required ones, as the option says. Hidden from screen readers when the field is required, since required already says it.",
    },
    {
      part: "control",
      element: "div",
      description:
        "Draws the border and holds the prefix, the start icon, the input, the suffix and the action buttons.",
    },
    {
      part: "prefix",
      element: "span",
      when: "prefix",
      description: "Text before the value, such as $ or https://. Read as part of the description.",
    },
    {
      part: "input",
      element: ["input", "textarea"],
      role: "textbox",
      description:
        "The native input, or a textarea when multiline. It carries the id, the value, aria-invalid and aria-describedby.",
    },
    {
      part: "suffix",
      element: "span",
      when: "suffix",
      description: "Text after the value, such as kg or USD. Read as part of the description.",
    },
    {
      part: "action",
      element: "button",
      when: "clearable or revealable",
      description:
        "A native button with a label: Clear (hidden while the field is empty) or Show password (a toggle with aria-pressed). At least 24 by 24 px.",
    },
    {
      part: "description",
      element: "p",
      when: "description",
      description: "A hint under the control, always in aria-describedby.",
    },
    {
      part: "error",
      element: "p",
      description:
        "An icon and the message, shown while the field is invalid and only then in aria-describedby. It takes the place of the description, so the layout does not jump.",
    },
    {
      part: "error-text",
      element: "span",
      description: "The message inside the error, after its icon; scripts write it here.",
    },
    {
      part: "counter",
      element: "p",
      when: "maxLength",
      description:
        "Characters left, counted as people see them (graphemes). It keeps its space and shows from 80% of the limit; over the limit it says how many are too many and the field is invalid.",
    },
  ],
  content: { children: [] },
  options: {
    label: {
      type: "string",
      default: null,
      required: true,
      maxLength: 200,
      i18n: true,
      reflect: null,
      description: "Names the field. Always visible; say what to type, not how.",
    },
    description: {
      type: "string",
      default: null,
      maxLength: 500,
      i18n: true,
      reflect: null,
      description: "A hint under the field: the format, a limit, why it is asked.",
    },
    placeholder: {
      type: "string",
      default: null,
      maxLength: 200,
      i18n: true,
      reflect: { attribute: "placeholder" },
      description:
        "An example value shown while empty. It disappears as people type, so never put instructions in it.",
    },
    value: {
      type: "string",
      default: null,
      maxLength: 2000,
      reflect: { attribute: "value" },
      description: "The starting text.",
    },
    name: {
      type: "string",
      default: null,
      maxLength: 200,
      reflect: { attribute: "name" },
      description: "The name the value is sent with in a form.",
    },
    type: {
      type: "enum",
      values: ["text", "email", "password", "search", "tel", "url"],
      default: "text",
      reflect: { attribute: "type" },
      description:
        "The kind of text, which picks the keyboard on phones and the native checks. Ignored when multiline. For numbers use text with inputMode.",
      valueDescriptions: {
        text: "Any text, and numbers together with inputMode.",
        email: "An email address, checked by the browser.",
        password: "Hidden characters; pasting stays allowed. Add revealable to let people see it.",
        search: "A search box; add clearable and a search start icon.",
        tel: "A phone number: the phone keypad, without a format check.",
        url: "A web address, checked by the browser.",
      },
    },
    multiline: {
      type: "boolean",
      default: false,
      reflect: { element: true },
      description: "A textarea for text of several lines, which people can make taller.",
    },
    rows: {
      type: "number",
      default: 3,
      min: 1,
      max: 50,
      step: 1,
      reflect: { attribute: "rows" },
      description: "Visible lines of a multiline field.",
    },
    size: {
      type: "enum",
      values: ["sm", "md", "lg"],
      default: null,
      reflect: { attribute: "data-bd-size" },
      description:
        "Height and text size, the same as buttons of that size, so they line up in a row. When not set it follows the nearest data-bd-size scope, md at the top.",
    },
    required: {
      type: "boolean",
      default: false,
      reflect: { attribute: "required" },
      description: "The field must be filled in; the browser checks it.",
    },
    disabled: {
      type: "boolean",
      default: false,
      reflect: { attribute: "disabled" },
      description: "Not available: it leaves the tab order and its value is not sent.",
    },
    readOnly: {
      type: "boolean",
      default: false,
      reflect: { attribute: "readonly" },
      description:
        "The value can be read, selected and copied but not changed. It stays focusable and is sent with the form.",
    },
    invalid: {
      type: "boolean",
      default: false,
      reflect: { attribute: "aria-invalid" },
      description:
        "Shows errorMessage from the start, as for an error the server found. In React it stays while the prop is true; the vanilla element checks the value again once it changes.",
    },
    errorMessage: {
      type: "string",
      default: null,
      maxLength: 500,
      i18n: true,
      reflect: { attribute: "data-bd-error-message", behavior: true },
      description:
        "What is wrong and how to fix it. Without it, the field shows the browser's own message.",
    },
    necessityIndicator: {
      type: "enum",
      values: ["optional", "required", "both", "none"],
      default: "optional",
      themeable: true,
      reflect: null,
      description: "Which fields say in their label whether they must be filled in.",
      valueDescriptions: {
        optional: "Optional fields say (optional): best when most fields are required.",
        required: "Required fields say (required): best when most fields are optional.",
        both: "Every field says which it is.",
        none: "No field says it; explain it above the form.",
      },
    },
    optionalLabel: {
      type: "string",
      default: "(optional)",
      maxLength: 40,
      i18n: true,
      reflect: null,
      description: "Added to the label of an optional field.",
    },
    requiredLabel: {
      type: "string",
      default: "(required)",
      maxLength: 40,
      i18n: true,
      reflect: null,
      description: "Added to the label of a required field.",
    },
    maxLength: {
      type: "number",
      default: null,
      min: 1,
      max: 100000,
      step: 1,
      reflect: { attribute: "data-bd-max-length" },
      description:
        "A soft limit: people can type past it, then see how many characters are too many and cannot send the form. Shows the counter.",
    },
    counterLabel: {
      type: "string",
      default: "Characters left: {count}",
      maxLength: 80,
      i18n: true,
      reflect: { attribute: "data-bd-counter-label" },
      description: "The counter under the limit; {count} is replaced by the characters left.",
    },
    counterOverLabel: {
      type: "string",
      default: "Characters over the limit: {count}",
      maxLength: 80,
      i18n: true,
      reflect: { attribute: "data-bd-counter-over-label" },
      description:
        "The counter, and the error, over the limit; {count} is replaced by the characters too many.",
    },
    prefix: {
      type: "string",
      default: null,
      maxLength: 40,
      reflect: null,
      description: "Short text before the value, such as a currency symbol.",
    },
    suffix: {
      type: "string",
      default: null,
      maxLength: 40,
      reflect: null,
      description: "Short text after the value, such as a unit.",
    },
    startIcon: {
      type: "enum",
      values: ICON_NAMES,
      default: null,
      reflect: null,
      description: "A decorative icon before the value, such as search.",
    },
    clearable: {
      type: "boolean",
      default: false,
      reflect: null,
      description:
        "Adds a Clear button while there is text. Clearing keeps the focus in the input. Not shown when disabled or read-only.",
    },
    clearLabel: {
      type: "string",
      default: "Clear",
      maxLength: 80,
      i18n: true,
      reflect: null,
      description: "The name of the Clear button.",
    },
    revealable: {
      type: "boolean",
      default: false,
      requires: { type: "password" },
      reflect: null,
      description: "Adds a Show password toggle button that shows the characters while pressed.",
    },
    revealLabel: {
      type: "string",
      default: "Show password",
      maxLength: 80,
      i18n: true,
      reflect: null,
      description:
        "The name of the Show password button. It does not change when pressed: aria-pressed says the state.",
    },
    autocomplete: {
      type: "string",
      default: null,
      maxLength: 100,
      reflect: { attribute: "autocomplete" },
      description:
        "What the browser may fill in: email, name, current-password, new-password, one-time-code…",
    },
    inputMode: {
      type: "enum",
      values: ["none", "text", "decimal", "numeric", "tel", "search", "email", "url"],
      default: null,
      reflect: { attribute: "inputmode" },
      description:
        "The keyboard on phones, without changing the type: numeric or decimal for numbers.",
    },
    validationTiming: {
      type: "enum",
      values: ["blur", "input", "submit"],
      default: "blur",
      themeable: true,
      reflect: { attribute: "data-bd-validation-timing", behavior: true },
      description:
        "When the error first shows. Once shown, it is checked again on every change, so it goes away as soon as the value is fixed.",
      valueDescriptions: {
        blur: "When the person leaves a field they changed, and on submit.",
        input: "While typing: for short values checked as typed, such as a code.",
        submit: "Only when the form is sent.",
      },
    },
  },
  passthrough: [
    "id",
    "form",
    "pattern",
    "minlength",
    "spellcheck",
    "autocapitalize",
    "enterkeyhint",
    "aria-describedby",
  ],
  states: [
    {
      name: "hover",
      expose: { pseudo: ":hover" },
      media: "(hover: hover)",
      description: "A pointer is over the control: its border darkens.",
    },
    {
      name: "focus-visible",
      expose: { pseudo: ":focus-visible" },
      description: "The input has the focus: the control shows the focus ring.",
    },
    {
      name: "disabled",
      expose: { pseudo: ":disabled" },
      description: "Not available: the whole field is faded.",
    },
    {
      name: "readonly",
      expose: { attribute: "readonly" },
      description:
        "Read-only: a subtle background behind the usual border, which keeps 3:1 on it; still focusable.",
    },
    {
      name: "invalid",
      expose: { aria: { "aria-invalid": "true" } },
      description: "The value is wrong: a danger border and the error with its icon and text.",
    },
    {
      name: "revealed",
      expose: { aria: { "aria-pressed": "true" } },
      description: "The Show password button is pressed: the characters are visible.",
    },
    {
      name: "over-limit",
      expose: { data: "data-bd-over-limit" },
      description: "On the counter, when the text is longer than maxLength.",
    },
    {
      name: "action",
      expose: { data: "data-bd-action" },
      description:
        "On each action button: clear or reveal, the action that scripts run when it is pressed.",
    },
  ],
  events: [
    { name: "input", native: true, description: "The value changed. Clearing fires it too." },
    {
      name: "change",
      native: true,
      description: "The person committed a new value, or cleared it.",
    },
    {
      name: "invalid",
      native: true,
      description:
        "Fired by the browser when the form is sent with a wrong value. The field shows its own error instead of the browser's bubble and the first wrong field takes the focus.",
    },
  ],
  keyboard: [
    { keys: ["Tab"], action: "Moves to the input, then to its action buttons.", native: true },
    {
      keys: ["Enter", "Space"],
      action: "On an action button: clears or shows the password.",
      native: true,
    },
  ],
  aria: {
    role: "textbox (implicit on input and textarea)",
    name: "From the visible label, through for and id.",
    notes: [
      "aria-describedby lists the prefix, suffix, description, the error while shown and the counter while shown, in that order, after any ids passed in.",
      "aria-invalid is always written, false or true.",
      "No aria-errormessage: support is uneven, and aria-describedby reaches every screen reader.",
      "The error is also said politely half a second after leaving the field, since the description is only read on focus.",
      "The start icon is decorative; the action buttons have their own names.",
    ],
  },
  tokens: [
    {
      name: "radius",
      type: "dimension",
      fallback: "control.radius",
      description: "Corner radius of the control.",
    },
    {
      name: "border-width",
      type: "dimension",
      fallback: "control.border-width",
      description: "Never 0: the border is what outlines the field, in forced colors too.",
    },
    {
      name: "border",
      type: "color",
      fallback: "color.border.control",
      description: "Border of the control at rest.",
    },
    {
      name: "border-hover",
      type: "color",
      fallback: "color.border.control-hover",
      description: "Border of the control under the pointer.",
    },
    {
      name: "bg",
      type: "color",
      fallback: "color.bg.field",
      description: "Background of the control.",
    },
    {
      name: "label-font-weight",
      type: "fontWeight",
      fallback: "font.weight.medium",
      description: "Weight of the label.",
    },
  ],
  motion: {
    transitions: "Border and background colors over duration.fast with easing.standard.",
    reducedMotion: "Color changes stay (nothing moves).",
  },
  examples: [
    {
      id: "default",
      title: "Required field",
      tree: {
        component: "field",
        props: { id: "full-name", label: "Full name", required: true, autocomplete: "name" },
      },
    },
    {
      id: "description",
      title: "With a description",
      tree: {
        component: "field",
        props: {
          id: "username",
          label: "Username",
          description: "Letters, digits and dashes. You can change it later.",
          required: true,
          autocomplete: "username",
          spellcheck: "false",
          autocapitalize: "none",
        },
      },
    },
    {
      id: "required",
      title: "Marked as required",
      tree: {
        component: "field",
        props: {
          id: "work-email",
          label: "Work email",
          type: "email",
          required: true,
          necessityIndicator: "required",
          autocomplete: "email",
        },
      },
    },
    {
      id: "optional",
      title: "Optional",
      tree: {
        component: "field",
        props: { id: "company", label: "Company", autocomplete: "organization" },
      },
    },
    {
      id: "invalid",
      title: "With an error",
      tree: {
        component: "field",
        props: {
          id: "email",
          label: "Email",
          type: "email",
          value: "ana@",
          required: true,
          invalid: true,
          errorMessage: "Enter an email address like name@example.com",
          autocomplete: "email",
        },
      },
    },
    {
      id: "disabled",
      title: "Disabled",
      tree: {
        component: "field",
        props: { id: "plan", label: "Plan", value: "Team", required: true, disabled: true },
      },
    },
    {
      id: "read-only",
      title: "Read-only",
      tree: {
        component: "field",
        props: {
          id: "account-id",
          label: "Account ID",
          value: "acc_29f81c",
          required: true,
          readOnly: true,
        },
      },
    },
    {
      id: "password",
      title: "Password people can show",
      tree: {
        component: "field",
        props: {
          id: "password",
          label: "Password",
          type: "password",
          required: true,
          revealable: true,
          autocomplete: "current-password",
        },
      },
    },
    {
      id: "search",
      title: "Search with Clear",
      tree: {
        component: "field",
        props: {
          id: "search",
          label: "Search projects",
          type: "search",
          value: "design",
          necessityIndicator: "none",
          startIcon: "search",
          clearable: true,
          enterkeyhint: "search",
        },
      },
    },
    {
      id: "prefix-suffix",
      title: "Prefix and suffix",
      tree: {
        component: "field",
        props: {
          id: "price",
          label: "Price",
          value: "120.00",
          required: true,
          prefix: "$",
          suffix: "USD",
          inputMode: "decimal",
          pattern: "[0-9]+([.][0-9]{1,2})?",
        },
      },
    },
    {
      id: "counter",
      title: "Near its limit",
      tree: {
        component: "field",
        props: {
          id: "display-name",
          label: "Display name",
          value: "Alejandra de la Fuente",
          required: true,
          maxLength: 25,
        },
      },
    },
    {
      id: "multiline",
      title: "Several lines",
      tree: {
        component: "field",
        props: {
          id: "message",
          label: "Message",
          description: "Tell us what happened and what you expected.",
          multiline: true,
          rows: 4,
          maxLength: 500,
        },
      },
    },
  ],
  lint: [
    {
      id: "field/placeholder-as-label",
      level: "error",
      message: "The placeholder repeats the label or holds instructions: put hints in description.",
    },
    {
      id: "field/invalid-needs-message",
      level: "warning",
      message: "invalid without errorMessage shows only the browser's message: say how to fix it.",
    },
    {
      id: "field/number-type",
      level: "warning",
      message: 'For numbers use type text with inputMode "numeric" or "decimal".',
    },
    {
      id: "field/label-unique",
      level: "warning",
      message: "Two fields in a view share a label: make each say what to type.",
    },
  ],
});
