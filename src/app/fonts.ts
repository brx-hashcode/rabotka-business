import { Manrope } from "next/font/google";
import localFont from "next/font/local";

/**
 * The text face, served from this site (downloaded at build): no request to
 * Google, no stylesheet to wait for before the page shows, and a fallback
 * sized to match so nothing jumps when it arrives.
 */
export const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

/**
 * Gilroy, the display face of rabotka-client's logo lockup (free cut: 300
 * and 800 only — font-bold resolves to ExtraBold, as in the client). The
 * .otf files in public/fonts stay for the share images (next/og).
 */
export const gilroy = localFont({
  src: [
    { path: "./fonts/Gilroy-Light.woff2", weight: "300", style: "normal" },
    { path: "./fonts/Gilroy-ExtraBold.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-gilroy",
  display: "swap",
});
