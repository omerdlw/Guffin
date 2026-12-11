import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { Button } from "@/design/primitives/button";
import { firstInView, slideFor } from "@/design/primitives/carousel";
import { Field } from "@/design/primitives/field";
import { Input } from "@/design/primitives/input";
import { OtpField } from "@/design/primitives/otp-field";
import { Rating } from "@/design/primitives/rating";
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

describe("rating", () => {
  const html = renderToStaticMarkup(
    h(Rating, { onChange: () => {}, value: 3.5 }),
  );

  test("is ten radios, half a star apart, one of them chosen", () => {
    expect(html).toContain('role="radiogroup"');
    expect(html.match(/role="radio"/g)).toHaveLength(10);
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="3.5 stars"');
  });
});

describe("otp field", () => {
  const html = renderToStaticMarkup(
    h(OtpField, { label: "Verification code", length: 6, value: "12" }),
  );

  test("is one labelled group of six boxes", () => {
    expect(html.match(/<input(?![^>]*aria-hidden)/g)).toHaveLength(6);
    expect(html).toContain('aria-label="Verification code"');
    expect(html).toContain('autoComplete="one-time-code"');
  });
});

describe("carousel keys", () => {
  // which slides hold something to focus
  const slides = [true, false, true, true];

  test.each([
    ["ArrowRight", 0, 2],
    ["ArrowLeft", 2, 0],
    ["ArrowLeft", 0, null],
    ["ArrowRight", 3, null],
    ["Home", 3, 0],
    ["End", 0, 3],
    ["a", 0, null],
  ])("%s from %i lands on %s", (key, from, expected) => {
    expect(slideFor(key, from, slides)).toBe(expected);
  });

  test("Tab starts at the first slide in view", () => {
    expect(firstInView([0, 100, 200, 300], 0)).toBe(0);
    expect(firstInView([0, 100, 200, 300], 150)).toBe(2);
    expect(firstInView([0, 100], 500)).toBe(1);
  });
});

describe("button", () => {
  const draw = (props: object) =>
    renderToStaticMarkup(
      h(Button, { intent: "primary", children: "Save", ...props }),
    );

  test("a loading button keeps focus and says it is busy", () => {
    const html = draw({ disabled: true, loading: true });
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain('disabled=""');
  });

  test("a disabled one leaves the Tab order", () => {
    expect(draw({ disabled: true })).toContain('disabled=""');
  });

  test("a finger gets 44px on a smaller button", () => {
    expect(draw({ size: "sm" })).toMatch(/class="[^"]*\bhit\b/);
  });
});
