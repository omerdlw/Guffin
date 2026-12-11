"use client";

import { type JSX, type ReactNode, useEffect, useRef, useState } from "react";
import { cn, DockLink } from "@/design";
import { REVIEW_POSTER } from "@/design/tokens";
import { formatShortDate } from "@/lib/format";
import { isRated } from "./model";
import { RatingStars } from "./rating";

export const REVIEW_ROW =
  "border-t border-border py-fib-4 first:border-t-0 first:pt-0";

const TITLE =
  "text-callout font-medium text-content underline decoration-transparent underline-offset-2 hover:decoration-current";

const FOLD = "line-clamp-5";

const TEXT = "max-w-prose text-callout text-pretty text-content-secondary";

const TOGGLE =
  "self-start text-footnote font-medium text-content-secondary hover:text-content";

function paragraphsOf(content: string): string[] {
  return content
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function ReviewText({
  clamp,
  content,
  isSpoiler,
}: {
  clamp: boolean;
  content: string;
  isSpoiler: boolean;
}): JSX.Element {
  const [revealed, setRevealed] = useState(!isSpoiler);
  const [open, setOpen] = useState(false);
  const [folds, setFolds] = useState(false);
  const folded = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const text = folded.current;
    if (!text) return;
    const watch = new ResizeObserver(() =>
      setFolds(text.scrollHeight > text.clientHeight + 1),
    );
    watch.observe(text);
    return () => watch.disconnect();
  }, [clamp, content, open, revealed]);

  if (!revealed) {
    return (
      <p className="text-body text-content-tertiary italic">
        This review may contain spoilers.{" "}
        <button
          className="font-medium text-content-secondary not-italic hover:text-content"
          onClick={() => setRevealed(true)}
          type="button"
        >
          Show it anyway
        </button>
      </p>
    );
  }
  const paragraphs = paragraphsOf(content);
  if (clamp) {
    return (
      <p className={cn("line-clamp-4", TEXT)} ref={folded}>
        {paragraphs.join(" ")}
      </p>
    );
  }
  if (!open) {
    return (
      <div className="flex flex-col gap-fib-1">
        <p className={cn(FOLD, TEXT, "whitespace-pre-line")} ref={folded}>
          {paragraphs.join("\n")}
        </p>
        {folds ? (
          <button
            className={TOGGLE}
            onClick={() => setOpen(true)}
            type="button"
          >
            More
          </button>
        ) : null}
      </div>
    );
  }
  return (
    <div className="flex max-w-prose flex-col gap-fib-3">
      {paragraphs.map((line, index) => (
        <p className={TEXT} key={index}>
          {line}
        </p>
      ))}
      <button className={TOGGLE} onClick={() => setOpen(false)} type="button">
        Less
      </button>
    </div>
  );
}

export function ReviewCard({
  actions,
  actionsInset = true,
  byline,
  clamp = false,
  content,
  date,
  dateLabel,
  href,
  isSpoiler = false,
  lead,
  leadShape = "poster",
  marks,
  meta,
  rating,
  stars,
  title,
  titleProps,
}: {
  actions?: ReactNode;
  actionsInset?: boolean;
  byline?: ReactNode;
  clamp?: boolean;
  content: string;
  date: string;
  dateLabel?: string;
  href: string;
  isSpoiler?: boolean;
  lead: ReactNode;
  leadShape?: "avatar" | "poster";
  marks?: ReactNode;
  meta?: ReactNode;
  rating: number | null;
  stars?: ReactNode;
  title: string;
  titleProps?: Record<string, string | undefined>;
}): JSX.Element {
  const scored =
    stars ??
    (isRated(rating) ? (
      <RatingStars className="shrink-0" rating={rating} size={14} />
    ) : null);
  const avatar = leadShape === "avatar";

  return (
    <article className="flex min-w-0 gap-fib-3 sm:gap-fib-4" data-kind="review">
      {avatar ? null : (
        <div className={cn("flex shrink-0 self-start", REVIEW_POSTER)}>
          {lead}
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-fib-3">
        <header className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 items-center gap-x-fib-3">
            {avatar ? <span className="flex shrink-0">{lead}</span> : null}
            <h3 className="flex min-w-0 items-baseline gap-x-fib-2">
              <DockLink
                className={cn(TITLE, "min-w-0 truncate")}
                href={href}
                {...titleProps}
              >
                {title}
              </DockLink>
              {meta ? (
                <span className="flex shrink-0 items-baseline gap-x-fib-2">
                  {meta}
                </span>
              ) : null}
            </h3>
            {scored || marks ? (
              <span className="ml-auto flex shrink-0 items-center gap-fib-2">
                {scored}
                {marks}
              </span>
            ) : null}
          </div>
          {byline ? (
            <div className="flex min-w-0 items-center">{byline}</div>
          ) : null}
        </header>
        {content ? (
          <ReviewText clamp={clamp} content={content} isSpoiler={isSpoiler} />
        ) : null}
        <footer className="flex min-w-0 items-center gap-x-fib-2 text-footnote text-content-tertiary tabular-nums">
          <time className="shrink-0" dateTime={date}>
            {dateLabel ?? formatShortDate(date)}
          </time>
          {actions ? (
            <>
              <span aria-hidden="true">·</span>
              <div className={cn("flex", actionsInset && "-my-2 -ml-2")}>
                {actions}
              </div>
            </>
          ) : null}
        </footer>
      </div>
    </article>
  );
}

export function ReviewMeta({
  children,
  meta = false,
}: {
  children: ReactNode;
  meta?: boolean;
}): JSX.Element {
  return (
    <span
      className={cn(
        meta
          ? "text-footnote text-content-tertiary tabular-nums"
          : "text-body font-medium text-content-tertiary",
      )}
    >
      {children}
    </span>
  );
}
