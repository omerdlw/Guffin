"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { useToast } from "@omerdlw/base-framework/notification";
import {
  requestEmailChange,
  requestEmailCode,
} from "@/social/account/auth/api";
import { getAuthErrorMessage } from "@/social/account/auth/model";
import { useAuth } from "@/social/account/auth/provider";
import { verificationSurface } from "@/social/surfaces";
import { requestJson } from "@/lib/http";
import { useTask } from "@/lib/hooks";
import { useAccount } from "../provider";
import { Mark } from "./panel";
import { Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import { Input } from "@/design/primitives/input";
import {
  SURFACE_META,
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TITLE,
  tileVariants,
} from "@/design/dock/surface";
import { useSurfacePreload } from "@/design/dock/define";
import { Field } from "@/design/primitives/field";
const DELETE_CONFIRMATION = "DELETE";

export function EmailForm() {
  const { account, refresh } = useAccount();
  const { openSurface } = useDockActions();
  useSurfacePreload(verificationSurface);
  const toast = useToast();
  const currentEmail = account?.email?.trim() ?? "";
  const [email, setEmail] = useState(currentEmail);
  const task = useTask({
    fallback: "Couldn't update your email. Please try again",
    message: getAuthErrorMessage,
  });
  const pending = task.pending;

  const updateEmail = () =>
    task.run(async () => {
      const target = await requestEmailChange(email);
      void verificationSurface.open(
        openSurface,
        {
          data: {
            email: target,
            onVerified: async () => {
              await refresh();
              toast("Email updated");
            },
            purpose: "change-email",
          },
        },
        { title: "Verify new email" },
      );
    });

  return (
    <div className={SURFACE_STACK}>
      <Field hideLabel label="New email">
        <Input
          disabled={pending}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="New email"
          type="email"
          value={email}
        />
      </Field>
      <Button
        intent="primary"
        width="full"
        disabled={pending || !email.trim() || email.trim() === currentEmail}
        loading={pending}
        onClick={updateEmail}
      >
        Verify and update email
      </Button>
    </div>
  );
}

export function DeletePanel() {
  const auth = useAuth();
  const router = useRouter();
  const { closeSurface, openSurface } = useDockActions();
  useSurfacePreload(verificationSurface);
  const [confirmation, setConfirmation] = useState("");
  const task = useTask({
    fallback: "Couldn't send a verification code. Please try again",
    message: getAuthErrorMessage,
  });
  const sending = task.pending;
  const email = auth.user?.email ?? "";
  const ready = confirmation === DELETE_CONFIRMATION && Boolean(email);

  async function deleteAccount() {
    await requestJson("/api/account/me", {
      body: JSON.stringify({ confirmation: DELETE_CONFIRMATION }),
      method: "DELETE",
    });
    await auth.signOut("local");
    closeSurface();
    router.replace("/?reason=account-deleted");
  }

  const sendCode = () => {
    if (!ready) return;
    void task.run(async () => {
      await requestEmailCode(email);
      void verificationSurface.open(
        openSurface,
        { data: { email, onVerified: deleteAccount } },
        { title: "Verify to delete" },
      );
    });
  };

  return (
    <div className={SURFACE_STACK}>
      <div className={tileVariants()}>
        <Mark icon="solar:danger-bold" tone="danger" />
        <span className={SURFACE_TEXT}>
          <span className={SURFACE_TITLE}>This can&apos;t be undone</span>
          <span className={SURFACE_META}>Your account is removed for good</span>
        </span>
      </div>
      <Field hideLabel label='Type "DELETE" to confirm'>
        <Input
          disabled={sending}
          onChange={(event) => setConfirmation(event.target.value)}
          placeholder='Type "DELETE" to confirm'
          value={confirmation}
        />
      </Field>
      <Button
        intent="danger"
        width="full"
        disabled={sending || !ready}
        loading={sending}
        onClick={sendCode}
      >
        <Icon icon="solar:letter-bold" size={16} />
        Send verification code
      </Button>
    </div>
  );
}
