import { ambientTheme } from "@omerdlw/base-framework/ambient";
import { controlsTheme } from "@omerdlw/base-framework/controls";
import { errorTheme } from "@omerdlw/base-framework/error";
import { defineTheme, type ThemeIcons } from "@omerdlw/base-framework/theme";
import { BUTTON } from "@/design/components/button";
import { Z_INDEX } from "@/design/foundations/z-index";
import { contextMenuThemeConfig } from "./context-menu";
import { dockThemeConfig } from "./dock";
import { modalThemeConfig } from "./modal";
import { notificationThemeConfig } from "./notification";

export const FRAMEWORK_ICONS: ThemeIcons = Object.freeze({
  back: "solar:alt-arrow-left-bold",
  close: "solar:close-bold",
  danger: "solar:danger-triangle-bold",
  error: "solar:danger-circle-bold",
  forbidden: "solar:forbidden-circle-bold",
  forward: "solar:rewind-10-seconds-forward-bold",
  next: "solar:alt-arrow-right-linear",
  pause: "mdi:pause",
  pip: "solar:pip-bold",
  play: "mdi:play",
  repeat: "solar:repeat-bold",
  rewind: "solar:rewind-10-seconds-back-bold",
  volumeLoud: "solar:volume-loud-bold",
  volumeMuted: "solar:volume-cross-bold",
  volumeSmall: "solar:volume-small-bold",
  wifi: "lucide:wifi",
  wifiOff: "lucide:wifi-off",
});

const ambientThemeConfig = defineTheme(ambientTheme, {
  slots: {
    transition: "",
  },
});

const controlsThemeConfig = defineTheme(controlsTheme, {
  slots: {
    rail: "pointer-events-none fixed hidden w-max max-w-[calc(100vw-8px)] lg:block",
    stack:
      "pointer-events-auto flex w-max max-w-full flex-col-reverse gap-y-1 data-[side=left]:items-end data-[side=right]:items-start",
  },
  styles: {
    rail: { zIndex: Z_INDEX.DOCK },
  },
});

const errorThemeConfig = defineTheme(errorTheme, {
  slots: {
    screen:
      "ui-motion w-screen h-screen flex flex-col gap-2.5 center bg-danger/10",
    icon: "bg-fill text-ink flex size-12 items-center justify-center rounded-full ring-1 ring-inset ring-edge-hover type-heading font-bold",
    title: "type-title font-semibold",
    retryButton: BUTTON.root({
      className: "px-5",
      intent: "primary",
      shape: "pill",
    }),
  },
});

export const themes = Object.freeze([
  errorThemeConfig,
  ambientThemeConfig,
  contextMenuThemeConfig,
  controlsThemeConfig,
  dockThemeConfig,
  modalThemeConfig,
  notificationThemeConfig,
]);
