import type { BuildResult } from "@design-bedrock/tokens";
import { useEffect, useRef, useState } from "react";
import { format, useI18n } from "../i18n/index.ts";
import type { ThemeStore } from "../state/store.ts";
import {
  CANVAS_STEPS,
  CONTROLS,
  type ControlName,
  canvasOf,
  EASINGS,
  type Easing,
  easingOf,
  FONT_STACKS,
  type FontStack,
  fontStackOf,
  isPill,
  type Mode,
  normalizeHex,
  ROLES,
  type Role,
  seedOf,
  setCanvas,
  setEasing,
  setFontStack,
  setPill,
  setSeed,
  type ThemeDoc,
} from "../state/theme-doc.ts";
import { Segmented, Switch } from "../ui/controls.tsx";
import { Moon, Sun } from "../ui/icons.tsx";
import { Slider } from "../ui/Slider.tsx";

const SECTIONS = ["color", "shape", "space", "type", "motion"] as const;
type Section = (typeof SECTIONS)[number];
const STEPS = [
  "50",
  "100",
  "150",
  "200",
  "300",
  "400",
  "500",
  "600",
  "700",
  "800",
  "850",
  "900",
  "950",
];

export interface PanelProps {
  store: ThemeStore;
  doc: ThemeDoc;
  build: BuildResult | null;
  reducedMotion: boolean;
  onReducedMotion(on: boolean): void;
}

export function Panel({ store, doc, build, reducedMotion, onReducedMotion }: PanelProps) {
  const { t } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<Section>("color");
  const [fade, setFade] = useState({ top: false, bottom: true });

  // The section bar follows the scroll: the active section is the last one whose top has passed.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const onScroll = () => {
      const top = root.getBoundingClientRect().top;
      let current: Section = "color";
      for (const name of SECTIONS) {
        const element = root.querySelector(`#sec-${name}`);
        if (element && element.getBoundingClientRect().top - top < 48) current = name;
      }
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 2) current = "motion";
      setSection(current);
      setFade({
        top: root.scrollTop > 2,
        bottom: root.scrollTop + root.clientHeight < root.scrollHeight - 2,
      });
    };
    onScroll();
    root.addEventListener("scroll", onScroll, { passive: true });
    return () => root.removeEventListener("scroll", onScroll);
  }, []);

  // Only the panel moves: scrollIntoView would scroll every ancestor, the page included.
  const scrollToSection = (name: Section) => {
    const root = scroller.current;
    const target = root?.querySelector<HTMLElement>(`#sec-${name}`);
    if (!root || !target) return;
    const top =
      target.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.scrollTo({ top, behavior: still ? "auto" : "smooth" });
  };

  const slider = (
    name: ControlName,
    label: string,
    extra: { description?: string | undefined; valueText?: string } = {},
  ) => {
    const c = CONTROLS[name];
    return (
      <Slider
        label={label}
        {...extra}
        value={c.read(doc)}
        custom={c.isCustom(doc)}
        min={c.min}
        max={c.max}
        step={c.step}
        stops={c.stops}
        fallback={c.fallback}
        unit={c.unit}
        onChange={(value, gesture) =>
          store.update((d) => c.write(d, value), gesture ? `slider:${name}` : undefined)
        }
        onCommit={() => store.endGesture()}
      />
    );
  };

  const height = CONTROLS.controlHeight.read(doc);
  const duration = CONTROLS.duration.read(doc);
  const fadeClass = [fade.top && "fade-top", fade.bottom && "fade-bottom"]
    .filter(Boolean)
    .join(" ");

  return (
    <aside className="panel" aria-label={t.sections.color}>
      <nav className="panel-nav">
        <div className="tabs" role="tablist">
          {SECTIONS.map((name) => (
            <button
              key={name}
              type="button"
              aria-current={section === name}
              onClick={() => scrollToSection(name)}
            >
              {t.sections[name]}
            </button>
          ))}
        </div>
      </nav>
      <div ref={scroller} className={`panel-scroll ${fadeClass}`}>
        <section className="sec" id="sec-color" aria-label={t.sections.color}>
          <div className="seeds">
            {ROLES.map((role) => (
              <SeedColor key={role} role={role} doc={doc} build={build} store={store} />
            ))}
          </div>
          <div className="stack">
            <span className="opt-label">{t.pageBackground}</span>
            <div className="chips">
              {(["light", "dark"] as Mode[]).map((mode, i) => (
                <CanvasChips
                  key={mode}
                  mode={mode}
                  doc={doc}
                  build={build}
                  store={store}
                  first={i === 0}
                />
              ))}
            </div>
          </div>
        </section>

        <section className="sec" id="sec-shape" aria-label={t.sections.shape}>
          {slider("radius", t.radius)}
          <Switch
            label={t.pill}
            description={t.pillDesc}
            checked={isPill(doc)}
            onChange={(on) => store.update((d) => setPill(d, on))}
          />
          {slider("lineWidth", t.lineWidth)}
          {slider("focusRing", t.focusRing)}
          {slider("disabledOpacity", t.disabledOpacity)}
        </section>

        <section className="sec" id="sec-space" aria-label={t.sections.space}>
          {slider("spacing", t.spacing)}
          {slider("controlHeight", t.controlHeight, {
            description: format(t.controlHeightDesc, { sm: height - 4, lg: height + 8 }),
          })}
          {slider("controlPadding", t.controlPadding)}
          {slider("cardPadding", t.cardPadding)}
        </section>

        <section className="sec" id="sec-type" aria-label={t.sections.type}>
          <FontChoices doc={doc} store={store} />
          {slider("textSize", t.textSize)}
          {slider("lineHeight", t.lineHeight)}
          {slider("headingWeight", t.headingWeight)}
        </section>

        <section className="sec" id="sec-motion" aria-label={t.sections.motion}>
          {slider("duration", t.duration, {
            description:
              duration === 0
                ? undefined
                : format(t.durationDesc, {
                    fast: Math.round(duration * 0.6),
                    slow: Math.round(duration * 1.6),
                  }),
            ...(duration === 0 ? { valueText: t.noMotion } : {}),
          })}
          <div className="opt">
            <span className="opt-label">{t.curve}</span>
            <Segmented<Easing>
              label={t.curve}
              small
              value={easingOf(doc)}
              options={(Object.keys(EASINGS) as Easing[]).map((value) => ({
                value,
                label: t.easings[value],
              }))}
              onChange={(value) => store.update((d) => setEasing(d, value))}
            />
          </div>
          <Switch
            label={t.reducedMotion}
            description={t.reducedMotionDesc}
            checked={reducedMotion}
            onChange={onReducedMotion}
          />
        </section>
      </div>
    </aside>
  );
}

function paletteOf(build: BuildResult | null, role: string): string[] {
  return STEPS.map((step) => {
    const token = build?.json.tokens[`palette.${role}.${step}`];
    return token && "value" in token ? token.value : "transparent";
  });
}

/** Index of the palette step whose color is closest to the seed, in plain sRGB distance. */
function nearestStep(colors: string[], hex: string): number {
  const rgb = (h: string) => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
  const full = hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join("")}` : hex;
  const [r, g, b] = rgb(full) as [number, number, number];
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  colors.forEach((color, i) => {
    if (!color.startsWith("#")) return;
    const [r2, g2, b2] = rgb(color) as [number, number, number];
    const distance = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  });
  return best;
}

function SeedColor({
  role,
  doc,
  build,
  store,
}: {
  role: Role;
  doc: ThemeDoc;
  build: BuildResult | null;
  store: ThemeStore;
}) {
  const { t } = useI18n();
  const seed = seedOf(doc, role);
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && normalizeHex(draft) === null;
  const colors = paletteOf(build, role);
  const near = nearestStep(colors, seed);
  const name = t.roles[role];
  const full = seed.length === 4 ? `#${[...seed.slice(1)].map((c) => c + c).join("")}` : seed;

  return (
    <div className="seed">
      <div className="seed-row">
        <label className="swatch" style={{ background: seed }}>
          <span className="sr-only">{format(t.pickColor, { role: name })}</span>
          <input
            type="color"
            value={full}
            onChange={(e) =>
              store.update((d) => setSeed(d, role, e.currentTarget.value), `seed:${role}`)
            }
            onBlur={() => store.endGesture()}
          />
        </label>
        <span className="seed-name">{name}</span>
        <input
          className="hex"
          aria-label={format(t.hexLabel, { role: name })}
          aria-invalid={invalid}
          spellCheck={false}
          value={draft ?? seed}
          onFocus={() => setDraft(seed)}
          onChange={(e) => {
            const text = e.currentTarget.value;
            setDraft(text);
            const hex = normalizeHex(text);
            if (hex) store.update((d) => setSeed(d, role, hex), `hex:${role}`);
          }}
          onBlur={() => {
            setDraft(null);
            store.endGesture();
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      </div>
      {invalid && <span className="field-error on">{t.hexInvalid}</span>}
      <div className="strip" aria-hidden="true">
        {colors.map((color, i) => (
          <span key={STEPS[i]} style={{ background: color }} />
        ))}
      </div>
      <div className="strip-marks" aria-hidden="true">
        {colors.map((_, i) => (
          <span key={STEPS[i]} className={i === near ? "on" : undefined} />
        ))}
      </div>
    </div>
  );
}

function CanvasChips({
  mode,
  doc,
  build,
  store,
  first,
}: {
  mode: Mode;
  doc: ThemeDoc;
  build: BuildResult | null;
  store: ThemeStore;
  first: boolean;
}) {
  const { t } = useI18n();
  const current = canvasOf(doc, mode);
  return (
    <>
      {!first && <span className="sep" aria-hidden="true" />}
      <span className="chips-mode" title={mode === "light" ? t.light : t.dark}>
        {mode === "light" ? <Sun /> : <Moon />}
      </span>
      <div
        className="chips-group"
        role="radiogroup"
        aria-label={`${t.pageBackground}: ${mode === "light" ? t.light : t.dark}`}
      >
        {CANVAS_STEPS[mode].map((step) => {
          const token = build?.json.tokens[`palette.gray.${step}`];
          const color = token && "value" in token ? token.value : "transparent";
          return (
            // biome-ignore lint/a11y/useSemanticElements: a color swatch styled as an ARIA radio
            <button
              key={step}
              type="button"
              role="radio"
              className="chip"
              aria-checked={current === step}
              aria-label={format(t.canvasStep, { step })}
              style={{ background: color }}
              onClick={() => store.update((d) => setCanvas(d, mode, step))}
            />
          );
        })}
      </div>
    </>
  );
}

function FontChoices({ doc, store }: { doc: ThemeDoc; store: ThemeStore }) {
  const { t } = useI18n();
  const current = fontStackOf(doc);
  return (
    <div className="stack-full">
      <span className="opt-label" id="font-label">
        {t.font}
      </span>
      <div className="choices" role="radiogroup" aria-labelledby="font-label">
        {(Object.keys(FONT_STACKS) as FontStack[]).map((name) => {
          const stack = FONT_STACKS[name];
          const family = stack
            ? stack.map((f) => (f.includes(" ") ? `"${f}"` : f)).join(", ")
            : undefined;
          return (
            // biome-ignore lint/a11y/useSemanticElements: a font sample styled as an ARIA radio
            <button
              key={name}
              type="button"
              role="radio"
              className="choice"
              aria-checked={current === name}
              onClick={() => store.update((d) => setFontStack(d, name))}
            >
              <span className="radio" aria-hidden="true" />
              <span>
                <b style={family ? { fontFamily: family } : undefined}>{t.fonts[name]}</b>
                <small>{stack ? stack.slice(0, 3).join(", ") : "system-ui"}</small>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
