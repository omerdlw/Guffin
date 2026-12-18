"use server";
import "server-only";
import { z } from "zod";
import { action } from "@/server/action";
import { type ActionResult, fail, ok } from "@/lib/result";
import {
  EXPLORE_KINDS,
  EXPLORE_SORTS,
  type ExplorePage,
  type WatchPlatform,
} from "./model";
import {
  EXPLORE_MAX_PAGE,
  readExplorePage,
  readWatchPlatforms,
} from "./queries";

const KIND = z.enum(EXPLORE_KINDS.map((kind) => kind.key));

const REGION = z.string().regex(/^[A-Z]{2}$/);

const ID = z.int().positive();

const FILTERS = z.object({
  decade: z.int().min(1900).max(2100).multipleOf(10).nullable(),
  genre: ID.nullable(),
  kind: KIND,
  provider: ID.nullable(),
  rating: z.int().min(0).max(10).nullable(),
  region: REGION.nullable(),
  sort: z.enum(EXPLORE_SORTS.map((sort) => sort.key)),
});

const LOAD_FAILED = "Couldn't load these titles. Please try again";

export const getExplorePageAction = action(
  {
    fallback: LOAD_FAILED,
    input: [FILTERS, z.int().min(1).max(EXPLORE_MAX_PAGE)],
    name: "Discover page read",
  },
  async ([filters, page]): Promise<ActionResult<{ page: ExplorePage }>> => {
    const result = await readExplorePage(filters, page);
    return result ? ok({ page: result }) : fail(LOAD_FAILED);
  },
);

export const getWatchPlatformsAction = action(
  {
    fallback: "Couldn't load the platforms. Please try again",
    input: [KIND, REGION],
    name: "Watch platforms read",
  },
  async ([kind, region]): Promise<
    ActionResult<{ platforms: WatchPlatform[] }>
  > => {
    const platforms = await readWatchPlatforms(kind, region);
    return platforms
      ? ok({ platforms })
      : fail("Couldn't load the platforms. Please try again");
  },
);
