import {
  announce,
  counterState,
  errorText,
  type FieldAttrs,
  type FieldOptions,
  renderField,
  setNativeValue,
  shouldValidate,
  toTiming,
  type ValidationEvent,
} from "@design-bedrock/core";
import {
  type ChangeEvent,
  type FocusEvent,
  type FormEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { toReact } from "./to-react.ts";

type Input = HTMLInputElement | HTMLTextAreaElement;

/** How long after leaving a field its error is said, as in the vanilla element. */
const ANNOUNCE_DELAY = 500;

export type FieldProps = Omit<FieldOptions, "value"> &
  FieldAttrs & {
    /** Controlled value: pair it with onChange. */
    value?: string;
    /** Starting value of an uncontrolled field. */
    defaultValue?: string;
    onChange?: (event: ChangeEvent<Input>) => void;
    onBlur?: (event: FocusEvent<Input>) => void;
    onFocus?: (event: FocusEvent<Input>) => void;
    /** The native input or textarea. */
    ref?: Ref<Input>;
  };

/**
 * A labelled text field or text area. Controlled with value and onChange, or uncontrolled with
 * defaultValue. It checks itself as validationTiming says; invalid and errorMessage add an error
 * the app found, such as one from the server, which stays until the app clears it.
 */
export function Field(props: FieldProps): ReactNode {
  const { value, defaultValue, onChange, onBlur, onFocus, ref, id, ...options } = props;
  const autoId = useId();
  const fieldId = id ?? autoId;
  const controlled = value !== undefined;
  const [typed, setTyped] = useState(defaultValue ?? "");
  const current = controlled ? value : typed;
  const [nativeError, setNativeError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const dirty = useRef(false);
  const input = useRef<Input | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const timing = toTiming(options.validationTiming);
  const maxLength = typeof options.maxLength === "number" ? options.maxLength : null;
  const counter = maxLength === null ? null : counterState(current, maxLength, options);
  const overText = counter?.over ? counter.text : "";
  const shown = options.invalid === true || nativeError !== null;

  // Over the limit the field is invalid for the form too, so it cannot be sent.
  useEffect(() => {
    input.current?.setCustomValidity(overText);
  }, [overText]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const validate = (element: Input, event: ValidationEvent) => {
    const state = maxLength === null ? null : counterState(element.value, maxLength, options);
    element.setCustomValidity(state?.over ? state.text : "");
    if (!shouldValidate(timing, event, { dirty: dirty.current, shown: nativeError !== null })) {
      return;
    }
    const message = element.validity.valid
      ? null
      : errorText({
          over: state?.over === true,
          overText: state?.text ?? "",
          errorMessage: options.errorMessage,
          validationMessage: element.validationMessage,
        });
    setNativeError(message);
    clearTimeout(timer.current);
    if (message && event === "blur") {
      timer.current = setTimeout(() => announce(message), ANNOUNCE_DELAY);
    }
  };

  const handleChange = (event: ChangeEvent<Input>) => {
    dirty.current = true;
    if (!controlled) setTyped(event.target.value);
    onChange?.(event);
    validate(event.target, "input");
  };

  const handleRootBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    if (input.current) validate(input.current, "blur");
  };

  const handleInvalid = (event: FormEvent<Input>) => {
    event.preventDefault();
    const element = event.currentTarget;
    validate(element, "submit");
    const form = element.form;
    if (form && firstInvalid(form) === element && document.activeElement !== element) {
      element.focus();
    }
  };

  const keepFocus = (event: { preventDefault(): void }) => {
    if (input.current && document.activeElement === input.current) event.preventDefault();
  };

  const setRef = useCallback(
    (node: Input | null) => {
      input.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const message = nativeError ?? options.errorMessage;
  const tree = renderField(
    {
      ...options,
      value: current,
      invalid: shown,
      ...(message === undefined ? {} : { errorMessage: message }),
    },
    { ...options, id: fieldId },
    { revealed },
  );
  return toReact(tree, {
    root: { onBlur: handleRootBlur },
    input: {
      ref: setRef,
      onChange: handleChange,
      onInvalid: handleInvalid,
      ...(onBlur ? { onBlur } : {}),
      ...(onFocus ? { onFocus } : {}),
      ...(controlled ? { value } : {}),
    },
    clear: {
      onMouseDown: keepFocus,
      onClick: () => {
        if (!input.current) return;
        setNativeValue(input.current, "");
        input.current.focus();
      },
    },
    reveal: {
      onMouseDown: keepFocus,
      onClick: () => setRevealed((on) => !on),
    },
  });
}

function firstInvalid(form: HTMLFormElement): Element | undefined {
  return [...form.elements].find(
    (element) => "validity" in element && !(element as HTMLInputElement).validity.valid,
  );
}
