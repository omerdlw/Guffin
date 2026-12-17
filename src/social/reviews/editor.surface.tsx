"use client";

import { type FormEvent, type JSX, useState } from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useToast } from "@omerdlw/base-framework/notification";
import { useTask } from "@/lib/hooks";
import { saveListCommentAction } from "./actions";
import {
  getReviewValidationError,
  REVIEW_EVENTS,
  REVIEW_ICON,
  REVIEW_MAX_LENGTH,
} from "./model";
import { Button } from "@/design/primitives/button";
import { defineSurface } from "@/design/dock/define";
import {
  SURFACE_ROWS,
  SURFACE_STACK,
  SurfacePart,
  SurfaceStage,
} from "@/design/dock/surface";
import { cn } from "@/design/tokens";
import { Textarea } from "@/design/primitives/input";

interface CommentEditorData {
  kind: "list";
  listId: string;
  onSaved?: () => void;
  review: { content: string } | null;
  title: string;
}

const COMMENT_EDITOR_SURFACE_WIDTH = 560;

export const reviewEditorSurface = defineSurface<{ data: CommentEditorData }>({
  component: CommentEditorSurface,
  description: ({ data }) => data.title,
  icon: REVIEW_ICON,
  title: ({ data }) => `${data.review !== null ? "Edit" : "Add"} Comment`,
  width: COMMENT_EDITOR_SURFACE_WIDTH,
});

function CommentEditorSurface({
  data,
}: {
  data: CommentEditorData;
}): JSX.Element {
  const toast = useToast();
  const { closeSurface } = useDockActions();
  const editing = data.review !== null;
  const [content, setContent] = useState(data.review?.content ?? "");
  const task = useTask({
    fallback: "Couldn't save your comment. Please try again",
    name: "CommentEditorSurface save",
  });
  const saving = task.pending;

  const text = content.trim();
  const problem = getReviewValidationError({
    allowRating: false,
    content,
    rating: null,
    requireText: true,
    textLabel: "comment",
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (problem) {
      toast(problem);
      return;
    }

    const result = await task.run(() =>
      saveListCommentAction(data.listId, text),
    );
    if (!result) return;
    data.onSaved?.();
    globalEvents.emit(REVIEW_EVENTS.CHANGE, {
      rating: null,
      reason: "save",
      tmdbId: null,
    });
    closeSurface?.();
  }

  return (
    <SurfaceStage>
      <form onSubmit={submit}>
        <div className={SURFACE_STACK}>
          <SurfacePart className="w-full" name="item">
            <label
              className={cn(
                SURFACE_ROWS,
                "cursor-text",
                saving && "opacity-50",
              )}
            >
              <Textarea
                appearance="bare"
                aria-label="Comment"
                className="field-sizing-content resize-none bg-transparent px-4 pt-4 pb-2 text-content scrollbar-none placeholder:text-content-tertiary"
                disabled={saving}
                maxHeight={240}
                maxLength={REVIEW_MAX_LENGTH}
                minHeight={96}
                onChange={(event) => setContent(event.target.value)}
                placeholder={`Share your thoughts on ${data.title}`}
                value={content}
              />
              <span className="flex h-7 items-center justify-end px-4 pb-2 text-caption text-content-tertiary tabular-nums select-none">
                {problem && text ? (
                  <span className="font-semibold text-danger">{problem}</span>
                ) : text ? (
                  `${text.length} / ${REVIEW_MAX_LENGTH}`
                ) : null}
              </span>
            </label>
          </SurfacePart>

          <SurfacePart className="w-full" name="item">
            <Button
              disabled={Boolean(problem)}
              intent="primary"
              loading={saving}
              type="submit"
              width="full"
            >
              {editing ? "Update Comment" : "Publish Comment"}
            </Button>
          </SurfacePart>
        </div>
      </form>
    </SurfaceStage>
  );
}
