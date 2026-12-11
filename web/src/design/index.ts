export { cn, recipe } from "@/design/tokens/recipe";

export { DesignProvider } from "@/design/provider";

export { ActionArrival, ActionIcon, ActionLabel } from "@/design/dock/action";

export { Avatar } from "@/design/primitives/avatar";
export {
  Backdrop,
  BackdropPreloader,
  BackdropProjection,
  type BackdropSize,
  BackdropSkeleton,
} from "@/design/primitives/backdrop";
export {
  Button,
  ExternalLink,
  Link,
  linkVariants,
  SkeletonButton,
  TextButton,
} from "@/design/primitives/button";
export { CardTilt } from "@/motion/effects/tilt";
export { Carousel } from "@/design/primitives/carousel";
export {
  HighlightGroup,
  useHighlight,
  useHighlightReset,
} from "@/design/primitives/highlight";
export { Icon, LOGO, type SvgIcon } from "@/design/primitives/icon";
export { Image } from "@/design/primitives/image";
export {
  Combobox,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/design/primitives/combobox";
export { Field } from "@/design/primitives/field";
export { OtpField } from "@/design/primitives/otp-field";
export { Rating, STAR_PATH } from "@/design/primitives/rating";
export { Input, INPUT, Textarea } from "@/design/primitives/input";
export { Toggle } from "@/design/primitives/toggle";
export { Loader, Spinner } from "@/design/primitives/loader";
export {
  MediaCard,
  type MediaCardAspect,
} from "@/design/primitives/media-card";
export {
  MoviePosterLink,
  MoviePosterPlaceholder,
} from "@/design/primitives/media-card";
export { Keyboard } from "@/design/provider";
export {
  Segmented,
  SegmentedSkeleton,
  SurfaceSegmented,
} from "@/design/primitives/segmented";
export { Select } from "@/design/primitives/select";
export {
  range,
  SKELETON,
  SKELETON_PARTS,
  SkeletonBlock,
  SkeletonCircle,
  SkeletonLines,
  SkeletonText,
} from "@/design/primitives/skeleton";
export { Switch } from "@/design/primitives/switch";
export { TipHost } from "@/design/primitives/tooltip";
export { accountTip, tipProps } from "@/design/primitives/tip";
export { Tooltip } from "@/design/primitives/tooltip";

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
} from "@/design/dock/surface";
export { defineSurface } from "@/design/dock/define";
export {
  lazySurface,
  preloadOnIntent,
  useAheadOfOpen,
  useSurfacePreload,
} from "@/design/dock/define";
export { SurfaceProse } from "@/design/dock/surface";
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
} from "@/design/dock/surface";

export { DockLink, FactLink } from "@/design/dock/link";
export { ProgressIcon } from "@/design/dock/progress-icon";
export { DockClear } from "@/design/dock/control";
export { useDockCommands } from "@/design/dock/control";
export { DockHover } from "@/design/dock/control";

export { GlassEngine } from "@/design/provider";
export { LiquidTouch } from "@/design/provider";
export { useStageLight } from "@/motion/choreography/stage";
