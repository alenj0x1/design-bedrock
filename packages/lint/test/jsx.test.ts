import { describe, expect, it } from "vitest";
import { type Finding, lintJsx } from "../src/index.ts";

const at = (findings: Finding[]) => findings.map((f) => `${f.rule} ${f.line}:${f.column}`);
const rules = (source: string) => lintJsx(source).map((f) => f.rule);
const IMPORT = 'import { Button, Icon } from "@design-bedrock/react";\n';

describe("lintJsx className and data-bd", () => {
  it("checks className strings", () => {
    expect(lintJsx('const a = <button className="bd-button">Save</button>;')).toEqual([]);
    expect(at(lintJsx('const a = <i className="x bd-buton" />;'))).toEqual(["class/unknown 1:27"]);
    expect(rules('const a = <i class="bd-button__label" />;')).toEqual(["class/unknown-part"]);
  });

  it("checks strings inside className expressions, leaving out names built from values", () => {
    const code =
      // biome-ignore lint/suspicious/noTemplateCurlyInString: JSX source under test
      "const a = <i className={cx('bd-buton', on && `bd-sr-only ${x} bd-nope`, `bd-${size}`)} />;";
    expect(lintJsx(code).map((f) => f.message.split(" ")[0])).toEqual(['"bd-buton"', '"bd-nope"']);
    // biome-ignore lint/suspicious/noTemplateCurlyInString: JSX source under test
    expect(lintJsx("const a = <i className={`bd-icon-${name}`} />;")).toEqual([]);
  });

  it("checks data-bd attributes with literal values", () => {
    expect(
      at(lintJsx('const a = <button className="bd-button" data-bd-tone="primary">a</button>;')),
    ).toEqual(["option/unknown-value 1:55"]);
    expect(
      rules('const a = <button className="bd-button" data-bd-tone={"primary"}>a</button>;'),
    ).toEqual(["option/unknown-value"]);
    expect(
      lintJsx('const a = <button className="bd-button" data-bd-tone={tone}>a</button>;'),
    ).toEqual([]);
  });

  it("reports data-bd-loading={false}, which React writes as the text false", () => {
    expect(
      rules('const a = <button className="bd-button" data-bd-loading={false}>a</button>;'),
    ).toEqual(["option/boolean-value"]);
    expect(
      lintJsx('const a = <button className="bd-button" data-bd-loading={busy}>a</button>;'),
    ).toEqual([]);
  });

  it("reports unknown data-bd attributes and options without a component", () => {
    expect(rules('const a = <div data-bd-variant="solid" />;')).toEqual(["option/unknown"]);
    expect(rules('const a = <main data-bd-mode="dark" data-bd-size="xl" />;')).toEqual([
      "option/unknown-value",
    ]);
  });
});

describe("lintJsx React components", () => {
  it("checks enum props of the components imported from @design-bedrock/react", () => {
    const findings = lintJsx(`${IMPORT}const a = <Button variant="primary">Save</Button>;`);
    expect(at(findings)).toEqual(["option/unknown-value 2:28"]);
    expect(findings[0]?.message).toContain("Button variant");
    expect(rules(`${IMPORT}const a = <Icon name="arow-left" />;`)).toEqual([
      "option/unknown-value",
    ]);
    expect(lintJsx(`${IMPORT}const a = <Button variant={v} size="sm">Save</Button>;`)).toEqual([]);
  });

  it("follows renamed and namespace imports", () => {
    expect(
      rules('import { Button as B } from "@design-bedrock/react";\nconst a = <B tone="x">a</B>;'),
    ).toEqual(["option/unknown-value"]);
    expect(
      rules(
        'import * as Bd from "@design-bedrock/react";\nconst a = <Bd.Button tone="x">a</Bd.Button>;',
      ),
    ).toEqual(["option/unknown-value"]);
  });

  it("leaves components from other libraries alone", () => {
    expect(
      lintJsx('import { Button } from "other-ui";\nconst a = <Button variant="primary" />;'),
    ).toEqual([]);
  });

  it("reports an icon-only Button without a name", () => {
    expect(at(lintJsx(`${IMPORT}const a = <Button><Icon name="x" /></Button>;`))).toEqual([
      "button/accessible-name 2:11",
    ]);
    expect(rules(`${IMPORT}const a = <Button />;`)).toEqual(["button/accessible-name"]);
  });

  it("accepts a name from aria-label, text, a labelled icon or an expression", () => {
    for (const body of [
      '<Button aria-label="Close"><Icon name="x" /></Button>',
      "<Button aria-label={t('close')}><Icon name=\"x\" /></Button>",
      '<Button><Icon name="x" /> Close</Button>',
      '<Button><Icon name="x" label="Close" /></Button>',
      "<Button>{label}</Button>",
      "<Button><>Close</></Button>",
      '<Button><span className="bd-sr-only">Close</span><Icon name="x" /></Button>',
      '<Button {...props}><Icon name="x" /></Button>',
      '<Button><Trans id="close" /></Button>',
    ]) {
      expect(lintJsx(`${IMPORT}const a = ${body};`), body).toEqual([]);
    }
  });

  it("does not count hidden or empty content as a name", () => {
    for (const body of [
      '<Button><span aria-hidden="true">×</span></Button>',
      "<Button>{/* Close */}</Button>",
      '<Button aria-label=""><Icon name="x" /></Button>',
    ]) {
      expect(rules(`${IMPORT}const a = ${body};`), body).toEqual(["button/accessible-name"]);
    }
  });

  it('reports as="a" without href', () => {
    expect(rules(`${IMPORT}const a = <Button as="a">Go</Button>;`)).toEqual([
      "button/link-needs-href",
    ]);
    expect(lintJsx(`${IMPORT}const a = <Button as="a" href={url}>Go</Button>;`)).toEqual([]);
    expect(rules('const a = <a className="bd-button">Go</a>;')).toEqual(["button/link-needs-href"]);
    expect(lintJsx('const a = <a className="bd-button" {...link}>Go</a>;')).toEqual([]);
  });

  it("warns from the second solid accent Button of a file", () => {
    const main = '<Button variant="solid" tone="accent">';
    const code = `${IMPORT}const a = <form>\n  ${main}Save</Button>\n  ${main}Send</Button>\n</form>;`;
    expect(at(lintJsx(code))).toEqual(["button/one-main-action 4:3"]);
    expect(
      lintJsx(`${IMPORT}const a = <>${main}Save</Button><Button tone="accent">x</Button></>;`),
    ).toEqual([]);
  });
});

describe("lintJsx field rules", () => {
  const FIELD = 'import { Field } from "@design-bedrock/react";\n';

  it("warns about two fields with the same label in a file", () => {
    const code = `${FIELD}const a = <form>\n  <Field label="Name" />\n  <Field label="name " />\n  <Field label={x} />\n</form>;`;
    expect(at(lintJsx(code))).toEqual(["field/label-unique 4:3"]);
  });

  it("explains number fields next to the unknown value", () => {
    expect(rules(`${FIELD}const a = <Field label="Age" type="number" />;`)).toEqual([
      "field/number-type",
      "option/unknown-value",
    ]);
  });

  it("reports a placeholder that repeats the label", () => {
    expect(rules(`${FIELD}const a = <Field label="Email" placeholder="Email" />;`)).toEqual([
      "field/placeholder-as-label",
    ]);
  });

  it("accepts the states of a component on its parts", () => {
    expect(
      lintJsx(
        'const a = <p className="bd-field__counter" data-bd-over-limit="">3</p>;\nconst b = <button className="bd-field__action" data-bd-action="clear" aria-label="Clear" />;',
      ),
    ).toEqual([]);
    expect(rules('const a = <p className="bd-field__counter" data-bd-tone="accent" />;')).toEqual([
      "option/unknown",
    ]);
  });
});

describe("lintJsx placement", () => {
  const FORM = 'import { Radio, RadioGroup, Select, Option } from "@design-bedrock/react";\n';

  it("leaves a component alone when its caller may place it", () => {
    expect(lintJsx(`${FORM}export const Choice = () => <Radio value="a">A</Radio>;`)).toEqual([]);
  });

  it("reports a radio inside another component than a radio group", () => {
    expect(
      at(lintJsx(`${FORM}const a = <Select label="x">\n  <Radio value="a">A</Radio>\n</Select>;`)),
    ).toEqual(["radio/in-group 3:3"]);
  });

  it("follows elements in expressions to the component around them", () => {
    const code = `${FORM}const a = (
  <Select label="Size">
    {sizes.map((size) => <Option key={size} label={size} />)}
  </Select>
);`;
    expect(lintJsx(code)).toEqual([]);
    const group = `${FORM}const a = <RadioGroup legend="Plan" name="p">{plans.map((p) => <Radio value={p}>{p}</Radio>)}</RadioGroup>;`;
    expect(lintJsx(group)).toEqual([]);
  });
});

describe("lintJsx display rules", () => {
  const UI = 'import { Alert, Progress } from "@design-bedrock/react";\n';

  it("needs a label on a progress bar", () => {
    expect(rules(`${UI}const a = <Progress value={3} />;`)).toEqual(["progress/label"]);
    expect(lintJsx(`${UI}const a = <Progress label="Uploading" value={3} />;`)).toEqual([]);
  });

  it("leaves assertive alerts in JSX alone: they show when the code runs", () => {
    expect(lintJsx(`${UI}const a = <Alert live="assertive">Lost the connection</Alert>;`)).toEqual(
      [],
    );
  });
});

describe("lintJsx elements and variables", () => {
  it('reports role="button" on a div or span', () => {
    expect(at(lintJsx('const a = (\n  <div role="button" onClick={go}>Save</div>\n);'))).toEqual([
      "html/role-button 2:3",
    ]);
    expect(rules("const a = <span role={'button'}>x</span>;")).toEqual(["html/role-button"]);
  });

  it("checks --bd-* variables in style objects and strings", () => {
    const code = 'const a = <div style={{ "--bd-colr": 1, color: "var(--bd-space-44)" }} />;';
    expect(at(lintJsx(code))).toEqual(["variable/unknown 1:26", "variable/unknown 1:53"]);
    expect(rules("const s = { '--_bd-bg': 'red' };")).toEqual(["variable/private"]);
    expect(rules("const s = { '--bd-color-text-default': 'red' };")).toEqual([
      "variable/semantic-color",
    ]);
    expect(rules("const s = { '--bd-button-radius': '0' };")).toEqual([]);
    expect(rules("const a = <Button style={{ '--bd-button-pressed-fg': '#fff' }} />;")).toEqual([
      "variable/component-contrast",
    ]);
    expect(rules("const s = { color: 'var(--bd-button-pressed-fg)' };")).toEqual([]);
  });

  it("finds elements in maps, conditions, attributes and nested functions", () => {
    const code = `${IMPORT}export function List({ items }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>{item.ok ? <i className="bd-nope" /> : null}</li>
      ))}
      <Tooltip content={<b className="bd-nope2" />} />
    </ul>
  );
}`;
    expect(rules(code)).toEqual(["class/unknown", "class/unknown"]);
  });
});

describe("lintJsx scanner", () => {
  it("is not fooled by TypeScript generics and comparisons", () => {
    const code = `import { useState } from "react";
const x = useState<string | null>(null);
const f = <T,>(value: T): Array<T> => [value];
function g<T extends object>(a: T) { return a; }
const less = a < b && c > d;
const shifted = 1 << 2;
const el = <div className="bd-nope" />;`;
    expect(at(lintJsx(code))).toEqual(["class/unknown 7:28"]);
  });

  it("skips strings, comments, templates and regular expressions", () => {
    const code = `const a = "<div className='bd-nope'>";
// <div className="bd-nope" />
/* <div className="bd-nope" /> */
const t = \`<div className="bd-nope" />\`;
const r = /<div className="bd-nope">/g;
const ok = <p>Don't stop</p>;`;
    expect(lintJsx(code)).toEqual([]);
  });

  it("reads text with quotes and braces in attributes", () => {
    const code = `const a = <p title="it's {fine}" data-x='a"b'>It's <b className="bd-nope">x</b></p>;`;
    expect(rules(code)).toEqual(["class/unknown"]);
  });

  it("survives broken code and deep nesting", () => {
    for (const code of ["<", "<div", "<div className=", "<div>{", "</div>", "<a><b></a>", "`${"]) {
      expect(() => lintJsx(code), code).not.toThrow();
    }
    const deep = `${"<div>".repeat(1000)}<i className="bd-nope" />${"</div>".repeat(1000)}`;
    expect(() => lintJsx(`const a = ${deep};`)).not.toThrow();
  });

  it("stays fast on code that looks like many open tags", () => {
    const code = "const f = (<T>(x) => x);\n".repeat(5000);
    const start = performance.now();
    lintJsx(code);
    expect(performance.now() - start).toBeLessThan(5000);
  });
});
