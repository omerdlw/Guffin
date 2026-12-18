import { SILENT_UNAUTHORIZED } from "@/social/follows/model";
import { requestJson } from "@/lib/http";
import type { CurrentAccount } from "./model";

export async function fetchCurrentAccount(): Promise<CurrentAccount | null> {
  const response = await requestJson<{ account: CurrentAccount | null }>(
    "/api/account/me",
    SILENT_UNAUTHORIZED,
  );
  return response.account;
}
