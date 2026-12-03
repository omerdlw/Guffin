"use server";
import "server-only";
import { z } from "zod";
import { action, TMDB_ID } from "@/features/auth/server";
import { type ActionResult, fail, ok } from "@/shared/result";
import { COMPANY_SORTS, type CompanyPage } from "./model";
import { COMPANY_MAX_PAGE, readCompanyFilms } from "./queries";

export const getCompanyFilmsAction = action(
  {
    fallback: "Couldn't load these movies. Please try again",
    input: [
      TMDB_ID,
      z.int().min(1).max(COMPANY_MAX_PAGE),
      z.enum(COMPANY_SORTS.map((sort) => sort.key)),
    ],
    name: "Company films read",
  },
  async ([company, page, sort]): Promise<
    ActionResult<{ films: CompanyPage }>
  > => {
    const films = await readCompanyFilms(company, page, sort);
    return films
      ? ok({ films })
      : fail("Couldn't load these movies. Please try again");
  },
);
