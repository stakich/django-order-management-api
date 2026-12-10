import type { ReactElement, SVGProps } from "react";
import { GARMENT_COLORS, type Garment } from "../catalog/catalog";

const PATHS: Record<Garment, ReactElement> = {
  tee: (
    <>
      <path fill="currentColor" d="M72 34 50 40 18 66l18 26 18-12v92h92V80l18 12 18-26-32-26-22-6q-28 22-56 0z" />
      <path d="M72 34q28 22 56 0" fill="none" stroke="rgba(0,0,0,.25)" strokeWidth="3" />
      <path d="M60 92v76M140 92v76" stroke="rgba(0,0,0,.08)" strokeWidth="10" />
    </>
  ),
  hoodie: (
    <>
      <path fill="currentColor" d="M74 40q26-34 52 0l26 8 26 78-20 6-14-40v84H56V92l-14 40-20-6 26-78z" />
      <path d="M76 42q24 34 48 0" fill="rgba(0,0,0,.22)" />
      <path d="M72 128h56l6 28H66z" fill="rgba(0,0,0,.12)" />
      <path d="M92 64v26M108 64v26" stroke="rgba(255,255,255,.7)" strokeWidth="3" strokeLinecap="round" />
      <path d="M56 166h88" stroke="rgba(0,0,0,.18)" strokeWidth="8" />
    </>
  ),
  jacket: (
    <>
      <path fill="currentColor" d="M70 32 100 46l30-14 24 12 24 82-20 6-12-40v86H54V84l-12 40-20-6 24-82z" />
      <path d="M100 46v128" stroke="rgba(0,0,0,.35)" strokeWidth="3" />
      <path d="M70 32l16 34 14-20 14 20 16-34" fill="rgba(0,0,0,.2)" />
      <path d="M64 120h22M114 120h22" stroke="rgba(0,0,0,.3)" strokeWidth="3" />
    </>
  ),
  pants: (
    <>
      <path fill="currentColor" d="M60 22h80l12 156h-42L100 76l-10 102H48z" />
      <path d="M60 34h80" stroke="rgba(0,0,0,.25)" strokeWidth="5" />
      <path d="M100 36v40" stroke="rgba(0,0,0,.25)" strokeWidth="3" />
      <path d="M64 160h30M106 160h30" stroke="rgba(0,0,0,.15)" strokeWidth="6" />
    </>
  ),
};

type GarmentArtProps = SVGProps<SVGSVGElement> & { garment: Garment; color?: string };

export function GarmentArt({ garment, color = GARMENT_COLORS[garment], style, ...rest }: GarmentArtProps) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" style={{ color, ...style }} {...rest}>
      {PATHS[garment]}
    </svg>
  );
}
