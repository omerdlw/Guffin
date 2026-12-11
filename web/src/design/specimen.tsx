"use client";

import {
  type CSSProperties,
  type JSX,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/design/primitives/button";
import { Field } from "@/design/primitives/field";
import { OtpField } from "@/design/primitives/otp-field";
import { Rating } from "@/design/primitives/rating";
import { Toggle } from "@/design/primitives/toggle";
import { Input, Textarea } from "@/design/primitives/input";
import { Segmented } from "@/design/primitives/segmented";
import { Select } from "@/design/primitives/select";
import { Switch } from "@/design/primitives/switch";
import {
  COLOURS,
  type Colour,
  type ContentRank,
  contentOn,
  glassGround,
  hexRgb,
  pageOf,
  ratio,
  type Rgb,
} from "@/design/tokens/colour";
import { cn } from "@/design/tokens/recipe";
import { RADIUS } from "@/design/tokens/shape";
import { SHELL, TONE, TONES } from "@/design/tokens/tones";
import { TYPE, type TypeStep } from "@/design/tokens/type";

/** The pages the specimen judges the system on: the ambient colour a page sets. */
const PANELS = [
  { name: "Neutral", page: "#000000", presence: 0 },
  { name: "Dark", page: "#1a2436", presence: 1 },
  { name: "Bright", page: "#3a2c10", presence: 1 },
] as const;

type Panel = (typeof PANELS)[number];

const RANKS = [
  "content",
  "content-secondary",
  "content-tertiary",
  "content-quaternary",
] as const satisfies readonly ContentRank[];

/** Fills, borders and the scrim are not read as text: a ratio means nothing. */
const NO_RATIO: ReadonlySet<Colour> = new Set([
  "surface",
  "surface-raised",
  "surface-overlay",
  "scrim",
  "fill",
  "fill-hover",
  "fill-pressed",
  "border",
  "border-strong",
  "border-control",
  "accent-fill",
  "accent-fill-hover",
  "accent-border",
]);

const RANK_CLASS: Record<ContentRank, string> = {
  content: "text-content",
  "content-secondary": "text-content-secondary",
  "content-tertiary": "text-content-tertiary",
  "content-quaternary": "text-content-quaternary",
};

const isRank = (name: Colour): name is ContentRank =>
  (RANKS as readonly string[]).includes(name);

const TYPE_CLASS: Record<TypeStep, string> = {
  caption: "text-caption",
  footnote: "text-footnote",
  body: "text-body",
  callout: "text-callout",
  reading: "text-reading",
  title: "text-title",
  heading: "text-heading",
  figure: "text-figure",
  "display-sm": "text-display-sm",
  "display-md": "text-display-md",
  "display-lg": "text-display-lg",
  "display-xl": "text-display-xl",
};

const RADIUS_CLASS: Record<keyof typeof RADIUS, string> = {
  mark: "rounded-mark",
  thumb: "rounded-thumb",
  inset: "rounded-inset",
  tile: "rounded-tile",
  card: "rounded-card",
  panel: "rounded-panel",
  sheet: "rounded-sheet",
  shell: "rounded-shell",
};

const INTENTS: readonly (keyof typeof TONES)[] = [
  ...(Object.keys(TONES) as (keyof typeof TONES)[]),
];

const SIZES = ["xs", "sm", "md", "lg"] as const;

const WHITE = "#ffffff";

/** Stands in for a poster: light and dark areas under text on media. */
const PICTURE =
  "linear-gradient(135deg, rgb(235 215 170), rgb(120 90 60) 45%, rgb(30 40 70))";

const OPTIONS = [
  { label: "Newest first", value: "newest" },
  { label: "Highest rated", value: "rated" },
  { label: "Shortest", value: "short" },
] as const;

const VIEWS = [
  { key: "grid", label: "Grid" },
  { key: "list", label: "List" },
] as const;

const format = (value: number) => `${value.toFixed(2)}:1`;

/** Resolves any CSS colour to sRGB through a canvas pixel. */
function resolver() {
  const context = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  return (value: string): [Rgb, number] | null => {
    if (!context) return null;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = "#000000";
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return [[r / 255, g / 255, b / 255], a / 255];
  };
}

/** Writes each measured ratio into its caption once the colours are computed. */
function measure(panel: HTMLElement) {
  const resolve = resolver();
  const paint = (el: Element) => {
    const found = resolve(getComputedStyle(el).backgroundColor);
    return found && found[1] > 0.99 ? found[0] : null;
  };
  const page = paint(panel);
  if (!page) return;
  for (const chip of panel.querySelectorAll<HTMLElement>("[data-measure]")) {
    const own = paint(chip);
    const ground =
      chip.dataset.measure === "content-inverse"
        ? paint(panel.querySelector('[data-measure="action"]') ?? chip)
        : page;
    const caption = chip.parentElement?.querySelector("[data-ratio]");
    if (own && ground && caption)
      caption.textContent = format(ratio(own, ground));
  }
}

function Section({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}): JSX.Element {
  return (
    <section className="flex flex-col gap-4">
      <h3 className={cn(TONE.label, "text-content-tertiary")}>{title}</h3>
      {children}
    </section>
  );
}

function Caption({
  children,
  name,
}: {
  children?: ReactNode;
  name: string;
}): JSX.Element {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="truncate text-footnote text-content">{name}</span>
      {children}
    </div>
  );
}

function Swatch({ colour, page }: { colour: Colour; page: Rgb }): JSX.Element {
  const token = `--color-${colour}`;
  const computed = isRank(colour)
    ? format(ratio(contentOn(colour, page), page))
    : null;
  return (
    <li className="flex items-center gap-3">
      <span
        className="size-control-md shrink-0 rounded-tile ring-1 ring-border-strong ring-inset"
        data-measure={computed || NO_RATIO.has(colour) ? undefined : colour}
        style={{ backgroundColor: `var(${token})` }}
      />
      <Caption name={token}>
        <span
          className="text-caption text-content-tertiary tabular-nums"
          data-ratio=""
        >
          {computed}
        </span>
      </Caption>
    </li>
  );
}

function Controls(): JSX.Element {
  const [sort, setSort] = useState<string>("newest");
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("grid");
  const [on, setOn] = useState(true);
  const [liked, setLiked] = useState(false);
  const [score, setScore] = useState<number | null>(3.5);
  const [code, setCode] = useState("12");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {INTENTS.map((intent) => (
          <div className="flex flex-col gap-1.5" key={intent}>
            <span className="text-caption text-content-tertiary">{intent}</span>
            <div className="flex flex-wrap items-center gap-2">
              {SIZES.map((size) => (
                <Button intent={intent} key={size} size={size}>
                  {size}
                </Button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <Input aria-label="Input" placeholder="Input" />
        <Textarea aria-label="Textarea" placeholder="Textarea" rows={3} />
        <Select
          ariaLabel="Select"
          onChange={setSort}
          options={OPTIONS}
          value={sort}
        />
        <Segmented
          ariaLabel="Segmented"
          items={VIEWS}
          onChange={setView}
          value={view}
        />
        <Switch aria-label="Switch" checked={on} onCheckedChange={setOn} />
        <Toggle
          intent="neutral"
          onPressedChange={setLiked}
          pressed={liked}
          shape="pill"
          size="sm"
        >
          Toggle
        </Toggle>
        <Field hint="A hint under the control" label="Field">
          <Input placeholder="Field" />
        </Field>
        <Field error="Something to fix" label="Field with an error">
          <Input placeholder="Field" />
        </Field>
        <Rating onChange={setScore} value={score} />
        <OtpField
          label="One-time code"
          length={6}
          onValueChange={setCode}
          value={code}
        />
      </div>
    </div>
  );
}

function Glass({ page }: { page: Rgb }): JSX.Element {
  const ground = glassGround(page);
  return (
    <div className="flex flex-col gap-4">
      <div
        className="flex flex-col rounded-panel p-4"
        style={{ backgroundColor: WHITE }}
      >
        <div className={cn(SHELL, "flex flex-col gap-1 rounded-shell p-5")}>
          {RANKS.map((rank) => (
            <p className={cn("text-body", RANK_CLASS[rank])} key={rank}>
              {rank} {format(ratio(contentOn(rank, page, "glass"), ground))}
            </p>
          ))}
        </div>
      </div>
      <div
        className="on-media flex flex-col gap-1 rounded-panel p-5"
        style={{ background: PICTURE }}
      >
        <p className="text-body text-content">on-media content</p>
        <p className="text-body text-content-secondary">
          on-media content-secondary
        </p>
        <p className="text-body text-content-tertiary">
          on-media content-tertiary
        </p>
        <p className="text-body text-content-quaternary">
          on-media content-quaternary
        </p>
      </div>
    </div>
  );
}

function PanelView({ name, page, presence }: Panel): JSX.Element {
  const root = useRef<HTMLDivElement>(null);
  const ground = pageOf(hexRgb(page));

  useEffect(() => {
    if (root.current) measure(root.current);
  }, []);

  return (
    <div
      className="flex min-w-0 flex-col gap-10 rounded-sheet bg-surface p-6 text-content"
      data-page-scope=""
      ref={root}
      style={
        {
          "--ambient-page": page,
          "--ambient-presence": presence,
        } as CSSProperties
      }
    >
      <header className="flex flex-col">
        <h2 className="text-title">{name}</h2>
        <p className="text-footnote text-content-tertiary">
          {page}, presence {presence}
        </p>
      </header>
      <Section title="Colour">
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {COLOURS.map((colour) => (
            <Swatch colour={colour} key={colour} page={ground} />
          ))}
        </ul>
      </Section>
      <Section title="Type">
        <ul className="flex flex-col gap-3">
          {(Object.keys(TYPE) as TypeStep[]).map((step) => (
            <li className="flex min-w-0 flex-col" key={step}>
              <span className="text-caption text-content-tertiary">
                {TYPE_CLASS[step]}
              </span>
              <span className={cn(TYPE_CLASS[step], "truncate")}>Guffin</span>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Radius">
        <ul className="grid grid-cols-4 gap-3">
          {(Object.keys(RADIUS) as (keyof typeof RADIUS)[]).map((key) => (
            <li className="flex flex-col gap-1.5" key={key}>
              <span
                className={cn(
                  RADIUS_CLASS[key],
                  "size-control-lg bg-fill-hover ring-1 ring-border-strong ring-inset",
                )}
              />
              <Caption name={RADIUS_CLASS[key]}>
                <span className="text-caption text-content-tertiary">
                  {RADIUS[key]}px
                </span>
              </Caption>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Controls">
        <Controls />
      </Section>
      <Section title="Glass">
        <Glass page={ground} />
      </Section>
    </div>
  );
}

export function Specimen(): JSX.Element {
  return (
    <main className="flex min-h-screen w-full flex-col gap-10 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-heading text-content">Design specimen</h1>
        <p className="text-body text-content-secondary">
          Every colour, type step, radius and control on three page colours.
          Ratios are WCAG contrast against the page.
        </p>
      </header>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        {PANELS.map((panel) => (
          <PanelView key={panel.name} {...panel} />
        ))}
      </div>
    </main>
  );
}
