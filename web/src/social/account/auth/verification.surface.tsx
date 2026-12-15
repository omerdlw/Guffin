"use client";

import { useEffect, useRef, useState } from "react";
import {
  DockSurfaceAction,
  DockSurfaceHeaderButton,
} from "@omerdlw/base-framework/dock";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useToast } from "@omerdlw/base-framework/notification";
import { motion, useReducedMotion } from "@/motion";
import {
  confirmEmailChange,
  hasAccountUsername,
  requestEmailChange,
  requestEmailCode,
  verifyEmailCode,
} from "./api";
import { AUTH_EVENTS, getAuthErrorMessage, sanitizeNextPath } from "./model";
import { defineSurface } from "@/design/dock/define";
import { OtpField } from "@/design/primitives/otp-field";
import { Loader } from "@/design/primitives/loader";
import {
  SurfacePart,
  SurfaceStage,
  useSurfacePart,
} from "@/design/dock/surface";

interface VerificationData {
  email: string;
  purpose?: "change-email" | "sign-in";
  next?: string | null;
  onVerified?: () => Promise<void> | void;
}

interface OtpState {
  code: string;
  invalid: boolean;
}

type VerificationBusy = "resending" | "submitting" | null;

interface VerificationSurfaceProps {
  close?: (result?: { success?: boolean }) => void;
  data: VerificationData;
}

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;
const ERROR_RESET_DELAY_MS = 700;
const VERIFICATION_SURFACE_WIDTH = 400;

const INITIAL_OTP_STATE: OtpState = { code: "", invalid: false };

function normalizeOtpValue(value?: string): string {
  return (value ?? "").replace(/\D/g, "").slice(0, OTP_LENGTH);
}

export const verificationSurface = defineSurface<{ data: VerificationData }>({
  component: VerificationSurface,
  description: ({ data }) => data.email,
  icon: "solar:shield-check-bold",
  title: ({ data }) =>
    data.purpose === "change-email" ? "Confirm email" : "Verify email",
  width: VERIFICATION_SURFACE_WIDTH,
});

function useResendCooldown(cooldownSeconds: number) {
  const startCooldown = () => Date.now() + cooldownSeconds * 1000;
  const [availableAt, setAvailableAt] = useState(startCooldown);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const remainingSeconds = Math.max(0, Math.ceil((availableAt - now) / 1000));

  const restart = () => {
    setAvailableAt(Date.now() + cooldownSeconds * 1000);
    setNow(Date.now());
  };

  return { canResend: remainingSeconds === 0, remainingSeconds, restart };
}

function VerificationSurface({ close, data }: VerificationSurfaceProps) {
  const toast = useToast();
  const row = useSurfacePart("row");
  const shouldReduceMotion = useReducedMotion();
  const { next, onVerified, purpose = "sign-in" } = data;
  const email = data.email.trim();
  const postAuthRedirect = sanitizeNextPath(next, "/account");

  const inputRef = useRef<HTMLInputElement | null>(null);
  const submission = useRef({ inFlight: false, lastCode: "" });
  const resetErrorTimeout = useRef<number | null>(null);

  const [otp, setOtp] = useState<OtpState>(INITIAL_OTP_STATE);
  const [busy, setBusy] = useState<VerificationBusy>(null);
  const cooldown = useResendCooldown(RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    return () => {
      if (resetErrorTimeout.current) {
        window.clearTimeout(resetErrorTimeout.current);
      }
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      inputRef.current?.focus?.();
    }, 60);
    return () => window.clearTimeout(timer);
  }, []);

  const resendCode = async () => {
    if (busy || !cooldown.canResend) return;

    setBusy("resending");
    try {
      if (purpose === "change-email") await requestEmailChange(email);
      else await requestEmailCode(email);
      setOtp(INITIAL_OTP_STATE);
      cooldown.restart();
      toast("New code sent. Check your email");
    } catch (error) {
      toast(
        getAuthErrorMessage(
          error,
          "Couldn't send a new code. Please try again",
        ),
      );
    } finally {
      setBusy(null);
    }
  };

  const rejectCode = (error: unknown) => {
    submission.current.lastCode = "";
    setOtp((current) => ({ ...current, invalid: true }));
    toast(
      getAuthErrorMessage(error, "That code didn't work. Please try again"),
    );

    if (resetErrorTimeout.current) {
      window.clearTimeout(resetErrorTimeout.current);
    }
    resetErrorTimeout.current = window.setTimeout(() => {
      setOtp(INITIAL_OTP_STATE);
      inputRef.current?.focus?.();
      resetErrorTimeout.current = null;
    }, ERROR_RESET_DELAY_MS);
  };

  const completeVerification = async (value: string) => {
    const code = normalizeOtpValue(value);
    if (
      code.length !== OTP_LENGTH ||
      busy ||
      submission.current.inFlight ||
      submission.current.lastCode === code
    ) {
      return;
    }

    submission.current = { inFlight: true, lastCode: code };
    setBusy("submitting");

    try {
      if (purpose === "change-email") await confirmEmailChange(email, code);
      else await verifyEmailCode(email, code);

      if (onVerified) {
        await onVerified();
        close?.({ success: true });
      } else if (await hasAccountUsername()) {
        close?.({ success: true });
        window.location.replace(postAuthRedirect);
      } else {
        globalEvents.emit(AUTH_EVENTS.SETUP_REQUIRED);
      }
    } catch (error) {
      rejectCode(error);
    } finally {
      submission.current.inFlight = false;
      setBusy(null);
    }
  };

  const changeCode = (value?: string) => {
    if (resetErrorTimeout.current) {
      window.clearTimeout(resetErrorTimeout.current);
      resetErrorTimeout.current = null;
    }
    const code = normalizeOtpValue(value);
    setOtp({ code, invalid: false });
    if (code.length === OTP_LENGTH) void completeVerification(code);
  };

  const resendLabel = cooldown.canResend
    ? "Resend"
    : `${cooldown.remainingSeconds}s`;

  return (
    <>
      <DockSurfaceAction>
        <DockSurfaceHeaderButton
          disabled={Boolean(busy) || !cooldown.canResend}
          onClick={resendCode}
        >
          {busy === "resending" ? <Loader>Resend</Loader> : resendLabel}
        </DockSurfaceHeaderButton>
      </DockSurfaceAction>

      <SurfaceStage className="px-3.5 py-1.5">
        <form
          aria-busy={Boolean(busy)}
          className="flex flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            void completeVerification(otp.code);
          }}
        >
          <SurfacePart name="item">
            <motion.div
              animate={
                otp.invalid && !shouldReduceMotion
                  ? {
                      x: [0, -8, 8, -5, 5, -2, 2, 0],
                      transition: { duration: 0.38, ease: "easeInOut" },
                    }
                  : { x: 0 }
              }
            >
              <OtpField
                boxProps={row}
                disabled={Boolean(busy)}
                firstRef={inputRef}
                invalid={otp.invalid}
                label="Verification code"
                length={OTP_LENGTH}
                onValueChange={changeCode}
                value={otp.code}
              />
            </motion.div>
          </SurfacePart>
        </form>
      </SurfaceStage>
    </>
  );
}
