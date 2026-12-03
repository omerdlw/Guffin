import { eq } from "drizzle-orm";
import { z } from "zod";
import { getCurrentAccount } from "@/features/account/queries";
import { route } from "@/features/auth/route";
import { requireRecentAuthentication } from "@/features/auth/server";
import { admin, viewer } from "@/infrastructure/db/client";
import { authUsers } from "@/infrastructure/db/schema";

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
    await admin().db.delete(authUsers).where(eq(authUsers.id, user.id));
    return { deleted: true };
  },
);
