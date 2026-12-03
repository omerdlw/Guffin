import { cn } from "@/design/recipe";
import { SURFACE_PANEL, SURFACE_SCROLL } from "./classes";

export function SurfaceProse({ text }: { text: string }) {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  return (
    <div
      className={cn(SURFACE_PANEL, SURFACE_SCROLL, "max-h-scroll-sm p-4")}
      data-scroll-native
    >
      <div className="flex flex-col gap-3 type-body leading-6 text-pretty wrap-anywhere text-ink-body select-text">
        {paragraphs.map((paragraph, index) => (
          <p className="whitespace-pre-line" key={index}>
            {paragraph}
          </p>
        ))}
      </div>
    </div>
  );
}
