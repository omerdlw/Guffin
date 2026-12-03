import { USER_MESSAGES } from "@omerdlw/base-framework/utils";

export type ActionResult<T extends object = object> =
  ({ success: true } & T) | { error: string; success: false };

export const fail = (error: string): { error: string; success: false } => ({
  error,
  success: false,
});

export const ok = <T extends object = object>(extra?: T) =>
  ({ success: true, ...extra }) as ActionResult<T>;

export const BAD_REQUEST =
  "Something went wrong. Refresh the page and try again";

export const RATE_LIMITED = USER_MESSAGES.rateLimited;
