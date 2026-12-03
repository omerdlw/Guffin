"use client";

import { createStore } from "@/shared/store";
import { useStore } from "@/shared/use-store";

export interface ReviewsPager {
  left: number;
  loading: boolean;
  more: () => void;
  stats: { average: number | null; rated: number; total: number };
}

export function describeReviewStats({
  average,
  rated,
  total,
}: ReviewsPager["stats"]): string {
  const reviews = `${total} ${total === 1 ? "review" : "reviews"}`;
  return average === null
    ? reviews
    : `★ ${average}/5 (${rated} rated) · ${reviews}`;
}

const pagerStore = createStore<ReviewsPager | null>(null);

export function setReviewsPager(next: ReviewsPager | null): void {
  pagerStore.set(next);
}

export function useReviewsPager(): ReviewsPager | null {
  return useStore(pagerStore);
}
