import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { Field } from "@/design/primitives/field";
import { Input } from "@/design/primitives/input";
import { Toggle } from "@/design/primitives/toggle";

describe("toggle", () => {
  test.each([true, false])("says whether it is pressed: %s", (pressed) => {
    const html = renderToStaticMarkup(h(Toggle, { pressed }, "Liked"));
    expect(html).toContain(`aria-pressed="${pressed}"`);
    expect(html).toContain('type="button"');
  });

  test("draws accent when pressed and its own intent when not", () => {
    const draw = (pressed: boolean) =>
      renderToStaticMarkup(h(Toggle, { intent: "neutral", pressed }, "x"));
    expect(draw(true)).not.toBe(
      draw(false).replace('aria-pressed="false"', 'aria-pressed="true"'),
    );
  });
});

describe("field", () => {
  const draw = (error?: string) =>
    renderToStaticMarkup(
      h(Field, {
        children: h(Input, { name: "username" }),
        error,
        hint: "3 to 30 letters",
        label: "Username",
      }),
    );

  test("shows its label and hint", () => {
    expect(draw()).toContain("Username");
    expect(draw()).toContain("3 to 30 letters");
  });

  test("an error takes the hint's place and marks the control", () => {
    expect(draw("Taken")).toContain("Taken");
    expect(draw("Taken")).not.toContain("3 to 30 letters");
    expect(draw("Taken")).toContain('aria-invalid="true"');
  });
});
