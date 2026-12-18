import { z } from "zod";
import { getCurrentAccount } from "@/social/account/queries";
import { route } from "@/server/route";
import { deleteAccount, requireRecentAuthentication } from "@/server/auth";
import { viewer } from "@/server/db/client";

const DELETE_CONFIRMATION = "DELETE";

export const GET = route({ caller: "user" }, async ({ user }) =>
  getCurrentAccount({ session: viewer(user.id), userId: user.id }),
);

export const DELETE = route(
  {
    body: z.object({
      confirmation: z
        .unknown()
        .refine(
          (value) => value === DELETE_CONFIRMATION,
          `Type "${DELETE_CONFIRMATION}" to permanently remove the account`,
        ),
    }),
    status: 400,
  },
  async () => {
    const user = await requireRecentAuthentication();
    await deleteAccount(user.id);
    return { deleted: true };
  },
);
