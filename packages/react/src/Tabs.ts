import {
  directionOf,
  nextIndex,
  panelValue,
  renderTabPanel,
  renderTabs,
  selectedIndex,
  type TabPanelOptions,
  type TabsAttrs,
  type TabsOptions,
  type TabsPanel,
} from "@design-bedrock/core";
import {
  isValidElement,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  useId,
  useState,
} from "react";
import { childList, flatten } from "./children.ts";
import { toReact } from "./to-react.ts";

export type TabPanelProps = TabPanelOptions & { children?: ReactNode };

/** One panel of Tabs, with the label of its tab. On its own, a plain block. */
export function TabPanel(props: TabPanelProps): ReactNode {
  const { children, ...options } = props;
  return toReact(renderTabPanel<ReactNode>(options, childList(children)));
}

export type TabsProps = Omit<TabsOptions, "value"> &
  TabsAttrs & {
    /** The selected panel's value, controlled: change it in onValueChange. */
    value?: string;
    /** The panel selected at first, uncontrolled. */
    defaultValue?: string;
    /** A tab was activated: `value` is its panel's value, or its index when it has none. */
    onValueChange?: (value: string) => void;
    children?: ReactNode;
    ref?: Ref<HTMLElement>;
  };

/** Tabs: the tab list is built from the TabPanel children's labels. */
export function Tabs(props: TabsProps): ReactNode {
  const { children, value, defaultValue, onValueChange, ref, ...options } = props;
  const autoId = useId();
  const [internal, setInternal] = useState(defaultValue);
  const current = value ?? internal;

  const panels: TabsPanel<ReactNode>[] = flatten(children)
    .filter((child): child is ReactElement<TabPanelProps> => isTabPanel(child))
    .map((element) => {
      const { children: content, ...panel } = element.props;
      return { ...panel, children: childList(content) };
    });
  const selected = selectedIndex(panels, current);

  const select = (index: number) => {
    const panel = panels[index];
    if (!panel || panel.disabled || index === selected) return;
    const next = panelValue(panel, index);
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };

  const ownTabs = (list: Element) => [
    ...list.querySelectorAll<HTMLButtonElement>(":scope > [role=tab]"),
  ];
  const tabOf = (target: EventTarget, list: Element) => {
    const tab = target instanceof Element ? target.closest("[role=tab]") : null;
    return tab && tab.parentElement === list ? tab : null;
  };

  const onClick = (event: MouseEvent<HTMLElement>) => {
    const tab = tabOf(event.target, event.currentTarget);
    if (tab) select(ownTabs(event.currentTarget).indexOf(tab as HTMLButtonElement));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const list = event.currentTarget;
    const tab = tabOf(event.target, list);
    if (!tab || event.altKey || event.ctrlKey || event.metaKey) return;
    const tabs = ownTabs(list);
    const next = nextIndex(tabs.indexOf(tab as HTMLButtonElement), event.key, {
      count: tabs.length,
      orientation: options.orientation === "vertical" ? "vertical" : "horizontal",
      dir: directionOf(list),
      disabled: (i) => tabs[i]?.disabled === true,
    });
    if (next === null) return;
    event.preventDefault();
    // The tabs are already in the DOM, so focus moves now; selecting re-renders after.
    tabs[next]?.focus();
    if (options.activation !== "manual") select(next);
  };

  const tabsOptions: TabsOptions = current === undefined ? options : { ...options, value: current };
  const tree = renderTabs<ReactNode>(tabsOptions, panels, options.id ?? autoId, options);
  return toReact(tree, { root: { ref }, list: { onClick, onKeyDown } });
}

function isTabPanel(child: ReactNode): boolean {
  return isValidElement(child) && child.type === TabPanel;
}
