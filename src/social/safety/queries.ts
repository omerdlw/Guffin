import "server-only";
import { type AnyColumn, type SQL, sql } from "drizzle-orm";

export function unhidden(author: AnyColumn): SQL<boolean> {
  return sql<boolean>`not private.hides(${author})`;
}
