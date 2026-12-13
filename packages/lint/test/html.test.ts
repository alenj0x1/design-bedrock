import { describe, expect, it } from "vitest";
import { type Finding, lintHtml, MAX_SOURCE } from "../src/index.ts";

/** "rule line:column" for each finding. */
const at = (findings: Finding[]) => findings.map((f) => `${f.rule} ${f.line}:${f.column}`);
const rules = (source: string) => lintHtml(source).map((f) => f.rule);

describe("lintHtml classes", () => {
  it("accepts component, part-less and utility classes", () => {
    expect(lintHtml('<button class="bd-button" type="button">Save</button>')).toEqual([]);
    expect(lintHtml('<span class="bd-sr-only">Close</span>')).toEqual([]);
    expect(lintHtml('<svg class="bd-icon" aria-hidden="true"></svg>')).toEqual([]);
  });

  it("ignores classes of other prefixes and template syntax", () => {
    expect(lintHtml('<div class="card bd card-bd-x bd-{{ name }}">x</div>')).toEqual([]);
  });

  it("reports an unknown class at the class, with the closest name", () => {
    const [finding] = lintHtml('<div>\n  <i class="x bd-buton">a</i></div>');
    expect(finding).toMatchObject({ rule: "class/unknown", level: "error", line: 2, column: 15 });
    expect(finding?.message).toContain('Did you mean "bd-button"?');
  });

  it("gives no guess when nothing is close", () => {
    const [finding] = lintHtml('<div class="bd-carousel"></div>');
    expect(finding?.rule).toBe("class/unknown");
    expect(finding?.message).not.toContain("Did you mean");
  });

  it("explains that BEM modifiers are attributes", () => {
    const [finding] = lintHtml('<button class="bd-button bd-button--solid">a</button>');
    expect(finding?.rule).toBe("class/unknown");
    expect(finding?.message).toContain('data-bd-variant="solid"');
    const [boolean] = lintHtml('<button class="bd-button bd-button--loading">a</button>');
    expect(boolean?.message).toContain("data-bd-loading");
  });

  it("reports parts that are not in the anatomy, or drawn by CSS", () => {
    expect(at(lintHtml('<b class="bd-button__label">a</b>'))).toEqual(["class/unknown-part 1:11"]);
    expect(rules('<b class="bd-button__spinner">a</b>')).toEqual(["class/unknown-part"]);
    expect(rules('<b class="bd-button__root">a</b>')).toEqual(["class/unknown-part"]);
  });
});

describe("lintHtml data-bd attributes", () => {
  it("accepts every value an option lists", () => {
    for (const variant of ["solid", "soft", "outline", "ghost"]) {
      expect(lintHtml(`<button class="bd-button" data-bd-variant="${variant}">a</button>`)).toEqual(
        [],
      );
    }
  });

  it("reports a value the option does not list, at the value", () => {
    const findings = lintHtml('<button class="bd-button" data-bd-tone="primary">a</button>');
    expect(at(findings)).toEqual(["option/unknown-value 1:41"]);
    expect(findings[0]?.message).toContain("neutral, accent or danger");
  });

  it("suggests the closest value", () => {
    const [finding] = lintHtml("<button class=bd-button data-bd-variant=solidd>a</button>");
    expect(finding?.message).toContain('Did you mean "solid"?');
  });

  it("reports an empty value of an enum", () => {
    expect(rules('<button class="bd-button" data-bd-variant>a</button>')).toEqual([
      "option/unknown-value",
    ]);
  });

  it("reports an attribute that is no option of the component", () => {
    const [finding] = lintHtml('<button class="bd-button" data-bd-varient="solid">a</button>');
    expect(finding).toMatchObject({ rule: "option/unknown", column: 27 });
    expect(finding?.message).toContain('Did you mean "data-bd-variant"?');
  });

  it("reports a component option on an element without a component", () => {
    const [finding] = lintHtml('<div data-bd-variant="solid">a</div>');
    expect(finding?.rule).toBe("option/unknown");
    expect(finding?.message).toContain("bd-button");
    expect(rules('<div data-bd-whatever="1"></div>')).toEqual(["option/unknown"]);
  });

  it("accepts the scopes on any element and checks their values", () => {
    expect(
      lintHtml('<main data-bd-mode="dark" data-bd-size="sm" data-bd-motion="none"></main>'),
    ).toEqual([]);
    expect(rules('<main data-bd-mode="dim"></main>')).toEqual(["option/unknown-value"]);
    expect(rules('<main data-bd-size="xl"></main>')).toEqual(["option/unknown-value"]);
  });

  it("accepts states the component sets, such as data-bd-flip", () => {
    expect(lintHtml('<svg class="bd-icon" data-bd-flip aria-hidden="true"></svg>')).toEqual([]);
  });

  it('reports a boolean attribute set to "false"', () => {
    const findings = lintHtml('<button class="bd-button" data-bd-loading="false">a</button>');
    expect(at(findings)).toEqual(["option/boolean-value 1:44"]);
    expect(lintHtml('<button class="bd-button" data-bd-loading>a</button>')).toEqual([]);
    expect(lintHtml('<button class="bd-button" data-bd-full-width="">a</button>')).toEqual([]);
  });

  it("reads attribute names in any case", () => {
    expect(rules('<button class="bd-button" DATA-BD-TONE="x">a</button>')).toEqual([
      "option/unknown-value",
    ]);
  });
});

describe("lintHtml accessibility", () => {
  it('reports role="button" on a div or span', () => {
    expect(at(lintHtml('<p>\n<div role="button">Save</div></p>'))).toEqual([
      "html/role-button 2:1",
    ]);
    expect(rules('<span role="button" tabindex="0">x</span>')).toEqual(["html/role-button"]);
    expect(lintHtml('<li role="button">x</li><div role="buttons">x</div>')).toEqual([]);
  });

  it("reports an icon-only button without a name", () => {
    const html =
      '<button class="bd-button">\n  <svg class="bd-icon" aria-hidden="true"></svg>\n</button>';
    expect(at(lintHtml(html))).toEqual(["button/accessible-name 1:1"]);
    expect(rules('<button class="bd-button"></button>')).toEqual(["button/accessible-name"]);
  });

  it("accepts a name from aria-label, aria-labelledby, text, a labelled icon or alt", () => {
    for (const html of [
      '<button class="bd-button" aria-label="Close"><svg class="bd-icon"></svg></button>',
      '<button class="bd-button" aria-labelledby="t"><svg class="bd-icon"></svg></button>',
      '<button class="bd-button"><svg class="bd-icon" aria-hidden="true"></svg> Close</button>',
      '<button class="bd-button"><svg class="bd-icon" role="img" aria-label="Close"></svg></button>',
      '<button class="bd-button"><img src="x.png" alt="Close"></button>',
      '<button class="bd-button"><span class="bd-sr-only">Close</span></button>',
    ]) {
      expect(lintHtml(html), html).toEqual([]);
    }
  });

  it("does not count hidden text, comments or white space as a name", () => {
    for (const html of [
      '<button class="bd-button"><span aria-hidden="true">×</span></button>',
      '<button class="bd-button"><span hidden>Close</span></button>',
      '<button class="bd-button"><!-- Close --> &nbsp; </button>',
      '<button class="bd-button" aria-label=" "></button>',
    ]) {
      expect(rules(html), html).toEqual(["button/accessible-name"]);
    }
  });

  it("reports a link button without href", () => {
    expect(at(lintHtml('<a class="bd-button">Go</a>'))).toEqual(["button/link-needs-href 1:1"]);
    expect(rules('<a class="bd-button" href="">Go</a>')).toEqual(["button/link-needs-href"]);
    expect(lintHtml('<a class="bd-button" href="/next">Go</a>')).toEqual([]);
    expect(lintHtml('<button class="bd-button">Go</button>')).toEqual([]);
  });

  it("warns from the second solid accent button of a page", () => {
    const main = '<button class="bd-button" data-bd-variant="solid" data-bd-tone="accent">';
    const findings = lintHtml(`${main}Save</button>\n${main}Send</button>\n${main}Go</button>`);
    expect(at(findings)).toEqual(["button/one-main-action 2:1", "button/one-main-action 3:1"]);
    expect(findings[0]?.level).toBe("warning");
    expect(
      lintHtml(
        `${main}Save</button><button class="bd-button" data-bd-variant="solid" data-bd-tone="danger">Delete</button>`,
      ),
    ).toEqual([]);
  });
});

describe("lintHtml placement", () => {
  it("knows a component has nothing around it in a whole page, not in a fragment", () => {
    const radio =
      '<label class="bd-radio"><input class="bd-radio__input" type="radio" value="a"> A</label>';
    expect(rules(`<!doctype html><html><body>${radio}</body></html>`)).toEqual(["radio/in-group"]);
    expect(lintHtml(radio)).toEqual([]);
    expect(
      lintHtml(
        `<body><fieldset class="bd-radio-group"><div class="bd-radio-group__items">${radio}${radio}</div></fieldset></body>`,
      ),
    ).toEqual([]);
  });
});

describe("lintHtml options it cannot see", () => {
  it("does not ask for an option that HTML does not carry on the root", () => {
    expect(
      lintHtml(
        '<div class="bd-progress"><label class="bd-progress__label" for="p">Upload</label><progress class="bd-progress__bar" id="p" max="100" value="3"></progress></div>',
      ),
    ).toEqual([]);
  });

  it("reads the words of a badge", () => {
    expect(rules('<span class="bd-badge">Waiting for the review</span>')).toEqual(["badge/short"]);
  });
});

describe("lintHtml styles", () => {
  it("checks <style> elements with their offsets in the file", () => {
    const html = "<p>a</p>\n<style>\n.x { color: var(--bd-colr-text-default); }\n</style>";
    expect(at(lintHtml(html))).toEqual(["variable/unknown 3:17"]);
  });

  it("checks style attributes", () => {
    expect(at(lintHtml('<p style="--_bd-bg: red; margin: var(--bd-space-3)">a</p>'))).toEqual([
      "variable/private 1:11",
    ]);
    expect(
      at(lintHtml('<p style="--bd-button-radius: 0; --bd-color-bg-canvas: #fff">a</p>')),
    ).toEqual(["variable/semantic-color 1:34"]);
    expect(
      at(lintHtml('<button class="bd-button" style="--bd-button-pressed-bg: red">a</button>')),
    ).toEqual(["variable/component-contrast 1:34"]);
    expect(at(lintHtml("<style>\n.bd-button { --bd-button-pressed-fg: #fff }\n</style>"))).toEqual([
      "variable/component-contrast 2:14",
    ]);
  });

  it("skips scripts and comments", () => {
    expect(
      lintHtml('<script>const s = "<div class=\'bd-nope\'>";</script><!-- <b class="bd-nope"> -->'),
    ).toEqual([]);
  });
});

describe("lintHtml input", () => {
  it("survives broken markup", () => {
    for (const html of ["<", "<button class=", '<a class="bd-button', "</div></span>", "<<<>>>"]) {
      expect(() => lintHtml(html)).not.toThrow();
    }
  });

  it("refuses a source over the limit with one finding", () => {
    const findings = lintHtml(" ".repeat(MAX_SOURCE + 1));
    expect(findings.map((f) => f.rule)).toEqual(["lint/too-large"]);
  });

  it("stops after 500 findings", () => {
    const findings = lintHtml('<i class="bd-x"></i>'.repeat(600));
    expect(findings).toHaveLength(501);
    expect(findings.at(-1)?.rule).toBe("lint/too-many");
  });

  it("quotes untrusted text, with control and bidi characters escaped", () => {
    const unsafe = (text: string) =>
      [...text].some((c) => {
        const code = c.codePointAt(0) ?? 0;
        return code < 0x20 || (code >= 0x202a && code <= 0x202e);
      });
    const [finding] = lintHtml('<main data-bd-mode="d\u202ek\u0007"></main>');
    expect(finding?.rule).toBe("option/unknown-value");
    expect(finding?.message).toContain("\\u202e");
    expect(unsafe(finding?.message ?? "")).toBe(false);
  });
});

describe("lintHtml headings", () => {
  it("reads the level from the element", () => {
    const h = (level: number) => `<h${level} class="bd-heading">Title</h${level}>`;
    expect(rules(`${h(1)}${h(2)}${h(3)}`)).toEqual([]);
    expect(rules(`${h(1)}${h(1)}`)).toEqual(["heading/one-h1"]);
    expect(rules(`${h(2)}${h(4)}`)).toEqual(["heading/skipped-level"]);
  });
});
