import "server-only";
import { report, trimToNull } from "@omerdlw/base-framework/utils";
import { createHash } from "node:crypto";
import nodemailer, { type Transporter } from "nodemailer";
import { Resend } from "resend";
import { describeUserAgent } from "@/lib/device";

export interface Message {
  idempotencyKey?: string;
  subject: string;
  text: string;
  to: string;
}

const DEFAULT_FROM = "Guffin <onboarding@resend.dev>";

let resend: Resend | null = null;
let smtp: Transporter | null = null;

function sender(): string {
  return trimToNull(process.env.EMAIL_FROM) ?? DEFAULT_FROM;
}

async function sendWithResend(key: string, message: Message): Promise<void> {
  resend ??= new Resend(key);
  const { error } = await resend.emails.send(
    {
      from: sender(),
      subject: message.subject,
      text: message.text,
      to: message.to,
    },
    message.idempotencyKey
      ? { idempotencyKey: message.idempotencyKey }
      : undefined,
  );
  if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
}

async function sendWithSmtp(url: string, message: Message): Promise<void> {
  smtp ??= nodemailer.createTransport(url);
  await smtp.sendMail({
    from: sender(),
    subject: message.subject,
    text: message.text,
    to: message.to,
  });
}

export async function sendEmail(message: Message): Promise<void> {
  const key = trimToNull(process.env.RESEND_API_KEY);
  const url = trimToNull(process.env.SMTP_URL);
  try {
    if (key) return await sendWithResend(key, message);
    if (url) return await sendWithSmtp(url, message);
  } catch (error) {
    report("Send email", error);
    throw error;
  }
  if (process.env.NODE_ENV === "development") {
    console.info(
      `[email] to ${message.to}: ${message.subject}\n${message.text}`,
    );
    return;
  }
  throw new Error(
    "No mail transport: set RESEND_API_KEY (or SMTP_URL locally)",
  );
}

export function otpEmail(
  to: string,
  otp: string,
  type: "sign-in" | "email-verification" | "change-email" | "forget-password",
): Message {
  const purpose =
    type === "change-email"
      ? "confirm your new email address"
      : "sign in to Guffin";
  return {
    idempotencyKey: `otp/${createHash("sha256").update(`${type}:${to}:${otp}`).digest("hex")}`,
    subject: `${otp} is your Guffin code`,
    text: `Use this code to ${purpose}:\n\n${otp}\n\nIt expires in 10 minutes. If you didn't ask for it, you can ignore this email.`,
    to,
  };
}

const SIGN_IN_TIME_FORMAT = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export interface SignIn {
  country: string | null;
  createdAt: Date;
  ipAddress: string | null;
  sessionId: string;
  userAgent: string | null;
}

/** Tells someone their account was opened from a browser it hasn't seen. */
export function newSignInEmail(
  to: string,
  siteUrl: string,
  signIn: SignIn,
): Message {
  const device = signIn.userAgent
    ? describeUserAgent(signIn.userAgent)
    : null;
  const details = [
    `When: ${SIGN_IN_TIME_FORMAT.format(signIn.createdAt)} UTC`,
    `Browser: ${device ? `${device.browser} on ${device.device}` : "Unknown"}`,
    signIn.ipAddress ? `IP address: ${signIn.ipAddress}` : null,
    signIn.country ? `Country: ${signIn.country}` : null,
  ].filter((line): line is string => line !== null);
  return {
    idempotencyKey: `sign-in/${signIn.sessionId}`,
    subject: "New sign-in to your Guffin account",
    text: [
      "Your Guffin account was just signed in to from a browser we haven't seen before.",
      details.join("\n"),
      "If this was you, there's nothing to do.",
      `If it wasn't, open ${siteUrl}, go to Account settings, sign out the session under Active sessions and remove any passkey you don't recognise. Then check that your email account is secure, since sign-in codes are sent there.`,
    ].join("\n\n"),
    to,
  };
}

export interface DigestTitle {
  kind: "movie" | "series";
  names: string[];
  people: number;
  title: string;
  tmdbId: number;
  year: number | null;
}

export interface Digest {
  titles: DigestTitle[];
  unread: number;
}

function digestLine(siteUrl: string, entry: DigestTitle): string {
  const others = entry.people - entry.names.length;
  const who =
    others > 0
      ? `${entry.names.join(", ")} and ${others} more`
      : entry.names.join(" and ");
  const year = entry.year ? ` (${entry.year})` : "";
  const path =
    entry.kind === "series"
      ? `/series/${entry.tmdbId}`
      : `/movie/${entry.tmdbId}`;
  return `- ${entry.title}${year}, watched by ${who}\n  ${siteUrl}${path}`;
}

/**
 * The weekly email: what the people someone follows watched and how many
 * notifications wait for them. Returns null when there is nothing to say.
 */
export function weeklyDigestEmail(
  to: string,
  name: string,
  siteUrl: string,
  week: string,
  digest: Digest,
): Message | null {
  if (digest.titles.length === 0 && digest.unread === 0) return null;
  const sections = [name ? `Hi ${name},` : "Hi,"];
  if (digest.titles.length > 0) {
    sections.push(
      "Here's what the people you follow watched this week:",
      digest.titles.map((entry) => digestLine(siteUrl, entry)).join("\n"),
    );
  }
  if (digest.unread > 0) {
    sections.push(
      `You have ${digest.unread} unread ${digest.unread === 1 ? "notification" : "notifications"} waiting at ${siteUrl}`,
    );
  }
  sections.push(
    "You get this once a week. To stop it, open Account settings > Notifications and turn off the weekly email.",
  );
  return {
    idempotencyKey: `digest/${createHash("sha256").update(`${to}:${week}`).digest("hex")}`,
    subject:
      digest.titles.length > 0
        ? "This week on Guffin: what your friends watched"
        : "This week on Guffin",
    text: sections.join("\n\n"),
    to,
  };
}
