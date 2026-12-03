"use client";

import type { ComponentProps, CSSProperties, MouseEventHandler } from "react";
import { Icon as IconifyIcon } from "@iconify-icon/react";
import { addCollection, type IconifyJSON } from "iconify-icon";
import collections from "./icons.json";

for (const collection of collections as unknown as IconifyJSON[])
  addCollection(collection);

export interface IconProps extends Omit<
  ComponentProps<typeof IconifyIcon>,
  "icon" | "size"
> {
  icon: string | ComponentProps<typeof IconifyIcon>["icon"];
  size?: number | string;
  color?: string;
  className?: string;
  style?: CSSProperties;
  onClick?: MouseEventHandler<HTMLElement>;
}

export function Glyph({
  className,
  color,
  icon,
  onClick,
  size,
  style,
  ...props
}: IconProps) {
  return (
    <IconifyIcon
      className={className}
      height={size}
      icon={icon}
      onClick={onClick}
      style={
        size === undefined
          ? { color, ...style }
          : { color, height: size, width: size, ...style }
      }
      width={size}
      {...props}
    />
  );
}

export function Icon({ className = "center", size = 20, ...props }: IconProps) {
  return <Glyph className={className} size={size} {...props} />;
}
