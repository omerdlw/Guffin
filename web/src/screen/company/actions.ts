"use server";
import "server-only";
import { z } from "zod";
import { action, TMDB_ID } from "@/server/action";
import { type ActionResult, fail, ok } from "@/lib/result";
import { COMPANY_SCOPES, COMPANY_SORTS, type CompanyPage } from "./model";
import { COMPANY_MAX_PAGE, readCompanyFilms } from "./queries";

export const getCompanyFilmsAction = action(
  {
    fallback: "Couldn't load these movies. Please try again",
    input: [
      TMDB_ID,
      z.int().min(1).max(COMPANY_MAX_PAGE),
      z.enum(COMPANY_SORTS.map((sort) => sort.key)),
      z.enum(COMPANY_SCOPES),
    ],
    name: "Company films read",
  },
  async ([company, page, sort, scope]): Promise<
    ActionResult<{ films: CompanyPage }>
  > => {
    const films = await readCompanyFilms(company, page, sort, scope);
    return films
      ? ok({ films })
      : fail("Couldn't load these movies. Please try again");
  },
);
