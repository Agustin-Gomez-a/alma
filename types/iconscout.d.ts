declare module "@iconscout/react-unicons" {
  import type { ComponentType, SVGProps } from "react";

  export type UniconProps = Omit<SVGProps<SVGSVGElement>, "color"> & {
    color?: string;
    size?: string | number;
  };

  export const UilAngleDown: ComponentType<UniconProps>;
  export const UilArrowLeft: ComponentType<UniconProps>;
  export const UilArrowRight: ComponentType<UniconProps>;
  export const UilBars: ComponentType<UniconProps>;
  export const UilBox: ComponentType<UniconProps>;
  export const UilCheck: ComponentType<UniconProps>;
  export const UilCheckCircle: ComponentType<UniconProps>;
  export const UilClock: ComponentType<UniconProps>;
  export const UilCopy: ComponentType<UniconProps>;
  export const UilCube: ComponentType<UniconProps>;
  export const UilDiamond: ComponentType<UniconProps>;
  export const UilEdit: ComponentType<UniconProps>;
  export const UilExpandArrowsAlt: ComponentType<UniconProps>;
  export const UilFire: ComponentType<UniconProps>;
  export const UilInstagram: ComponentType<UniconProps>;
  export const UilLamp: ComponentType<UniconProps>;
  export const UilLayerGroup: ComponentType<UniconProps>;
  export const UilMinus: ComponentType<UniconProps>;
  export const UilPalette: ComponentType<UniconProps>;
  export const UilPlus: ComponentType<UniconProps>;
  export const UilReceipt: ComponentType<UniconProps>;
  export const UilRedo: ComponentType<UniconProps>;
  export const UilRefresh: ComponentType<UniconProps>;
  export const UilSearch: ComponentType<UniconProps>;
  export const UilSearchMinus: ComponentType<UniconProps>;
  export const UilSearchPlus: ComponentType<UniconProps>;
  export const UilSetting: ComponentType<UniconProps>;
  export const UilShareAlt: ComponentType<UniconProps>;
  export const UilShieldCheck: ComponentType<UniconProps>;
  export const UilShoppingBag: ComponentType<UniconProps>;
  export const UilSignout: ComponentType<UniconProps>;
  export const UilSpinnerAlt: ComponentType<UniconProps>;
  export const UilStar: ComponentType<UniconProps>;
  export const UilStore: ComponentType<UniconProps>;
  export const UilSun: ComponentType<UniconProps>;
  export const UilSync: ComponentType<UniconProps>;
  export const UilTimes: ComponentType<UniconProps>;
  export const UilTrashAlt: ComponentType<UniconProps>;
  export const UilTruck: ComponentType<UniconProps>;
  export const UilWhatsapp: ComponentType<UniconProps>;
}
