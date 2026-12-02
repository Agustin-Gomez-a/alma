"use client";

import type { ComponentType } from "react";
import {
  UilAngleDown,
  UilArrowLeft,
  UilArrowRight,
  UilBars,
  UilBox,
  UilCheck,
  UilCheckCircle,
  UilCopy,
  UilDiamond,
  UilExpandArrowsAlt,
  UilFire,
  UilInstagram,
  UilLamp,
  UilLayerGroup,
  UilMinus,
  UilPalette,
  UilPlus,
  UilReceipt,
  UilRedo,
  UilSearchMinus,
  UilSearchPlus,
  UilSetting,
  UilShareAlt,
  UilShieldCheck,
  UilShoppingBag,
  UilSignout,
  UilSpinnerAlt,
  UilStar,
  UilSun,
  UilSync,
  UilTimes,
  UilTruck,
  UilWhatsapp,
  type UniconProps,
} from "@iconscout/react-unicons";

type IconProps = Omit<UniconProps, "width" | "height"> & {
  width?: string | number;
  height?: string | number;
};

function wrapUnicon(Icon: ComponentType<UniconProps>, defaultSize = 20) {
  return function IconWrapper({ width, height, size, ...rest }: IconProps) {
    const resolvedSize = size ?? width ?? height ?? defaultSize;
    return <Icon size={resolvedSize} aria-hidden="true" {...rest} />;
  };
}

export const MenuIcon = wrapUnicon(UilBars, 22);
export const CloseIcon = wrapUnicon(UilTimes, 22);
export const BagIcon = wrapUnicon(UilShoppingBag, 21);
export const BagEmptyIcon = wrapUnicon(UilShoppingBag, 36);
export const ArrowIcon = wrapUnicon(UilArrowRight, 18);
export const PlusIcon = wrapUnicon(UilPlus, 16);
export const MinusIcon = wrapUnicon(UilMinus, 16);
export const ProductIcon = wrapUnicon(UilBox, 18);
export const ReceiptIcon = wrapUnicon(UilReceipt, 18);
export const LogoutIcon = wrapUnicon(UilSignout, 20);
export const SettingsIcon = wrapUnicon(UilSetting, 18);
export const SparklesIcon = wrapUnicon(UilDiamond, 18);
export const FlameIcon = wrapUnicon(UilFire, 18);
export const WhatsAppIcon = wrapUnicon(UilWhatsapp, 18);
export const CheckCircleIcon = wrapUnicon(UilCheckCircle, 16);
export const ChevronDownIcon = wrapUnicon(UilAngleDown, 18);
export const PaletteIcon = wrapUnicon(UilPalette, 18);
export const RefreshIcon = wrapUnicon(UilRedo, 18);
export const SyncIcon = wrapUnicon(UilSync, 18);
export const SpinnerIcon = wrapUnicon(UilSpinnerAlt, 22);
export const InstagramIcon = wrapUnicon(UilInstagram, 16);
export const TruckIcon = wrapUnicon(UilTruck, 16);
export const ShieldIcon = wrapUnicon(UilShieldCheck, 16);
export const StarIcon = wrapUnicon(UilStar, 16);
export const SunIcon = wrapUnicon(UilSun, 22);
export const LampIcon = wrapUnicon(UilLamp, 22);
export const LayersIcon = wrapUnicon(UilLayerGroup, 22);
export const DiamondIcon = wrapUnicon(UilDiamond, 22);
export const ArrowLeftIcon = wrapUnicon(UilArrowLeft, 18);
export const ZoomInIcon = wrapUnicon(UilSearchPlus, 18);
export const ZoomOutIcon = wrapUnicon(UilSearchMinus, 18);
export const ExpandIcon = wrapUnicon(UilExpandArrowsAlt, 18);
export const ShareIcon = wrapUnicon(UilShareAlt, 18);
export const CopyIcon = wrapUnicon(UilCopy, 16);
export const CheckIcon = wrapUnicon(UilCheck, 16);
