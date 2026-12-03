export { cn, recipe } from "@/design/recipe";

export { DesignProvider } from "@/design/provider";

export {
  ActionArrival,
  ActionIcon,
  ActionLabel,
  ActionTip,
} from "@/design/components/action-content";

export { Avatar } from "@/design/components/avatar";
export {
  BACKDROP_FILL,
  BACKDROP_HERO,
  BACKDROP_HERO_MASK,
  BACKDROP_HERO_TALL_MASK,
  BackdropHeroSkeleton,
} from "@/design/components/backdrop";
export { Button } from "@/design/components/button";
export { CardTilt } from "@/design/components/card-tilt";
export { Carousel } from "@/design/components/carousel";
export { useConfirm, useConfirmedAction } from "@/design/components/confirm";
export {
  HighlightGroup,
  useHighlight,
  useHighlightReset,
} from "@/design/components/highlight";
export { Icon } from "@/design/components/icon";
export { Image } from "@/design/components/image";
export { Input, INPUT, Textarea } from "@/design/components/input";
export {
  DockLink,
  ExternalLink,
  FactLink,
  Link,
  linkVariants,
  TextButton,
} from "@/design/components/link";
export { Loader, Spinner } from "@/design/components/loader";
export { LOADING_HANDOFF_SCRIPT } from "@/design/components/loading-ghost";
export { Logo } from "@/design/components/logo";
export {
  MediaCard,
  type MediaCardAspect,
} from "@/design/components/media-card";
export { NoTab } from "@/design/components/no-tab";
export { PageNav } from "@/design/components/page-nav";
export { Room, useShowing } from "@/design/components/room";
export { RouteError } from "@/design/components/route-error";
export { RouteLoading } from "@/design/components/route-loading";
export {
  SegmentedControl,
  SurfaceSegmentedControl,
} from "@/design/components/segmented-control";
export { Select } from "@/design/components/select";
export {
  SegmentedSkeleton,
  SKELETON,
  SkeletonBlock,
  SkeletonButton,
  SkeletonLines,
  SkeletonText,
} from "@/design/components/skeleton";
export { Switch } from "@/design/components/switch";
export { TipHost } from "@/design/components/tooltip/host";
export { accountTip, tipProps } from "@/design/components/tooltip/props";
export { Tooltip } from "@/design/components/tooltip/tooltip";

export {
  GROUP_HIGHLIGHT,
  groupRowVariants,
  rowVariants,
  SURFACE_GROUP,
  SURFACE_META,
  SURFACE_PANEL,
  SURFACE_POSTER,
  SURFACE_ROW,
  SURFACE_ROW_LABEL,
  SURFACE_ROWS,
  SURFACE_SCROLL,
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TILE_END,
  SURFACE_TILE_INNER,
  SURFACE_TITLE,
  tileVariants,
} from "@/design/surface/classes";
export { defineSurface } from "@/design/surface/define";
export {
  lazySurface,
  preloadOnIntent,
  useAheadOfOpen,
  useSurfacePreload,
} from "@/design/surface/lazy";
export { SurfaceProse } from "@/design/surface/prose";
export {
  DockAction,
  SurfaceLoading,
  SurfacePart,
  SurfaceSearch,
  SurfaceStage,
  SurfaceStyle,
  SurfaceSwap,
  useSurfacePart,
  useSurfaceSearch,
} from "@/design/surface/surface";

export { DockClear } from "@/design/dock/clear";
export { useDockCommands } from "@/design/dock/commands";
export {
  DockCompact,
  useHoldDockCompact,
  useKeepDockCard,
} from "@/design/dock/compact";

export { COMPACT_SEARCH_WIDTH } from "@/design/theme/dock-motion";

export { GlassEngine } from "@/design/glass/engine";
export { LiquidTouch } from "@/design/glass/liquid-touch";
export { useStageLight } from "@/design/ambient";
