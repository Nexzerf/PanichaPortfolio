import localFont from "next/font/local";

/*
 * Fonts are kept in this repository (./fonts, all under the SIL Open Font License) rather than
 * fetched from Google while building: a build failed when Google's answer couldn't be read.
 *
 * Each script is its own file with a unicode-range, so characters pick the right file.
 * globals.css joins them into --font-display and --font-body.
 */

// Headings: Kanit — compact, modern Thai with a clean geometric Latin.
const kanitLatin = localFont({
  src: [
    { path: "./fonts/kanit-latin-300.woff2", weight: "300" },
    { path: "./fonts/kanit-latin-400.woff2", weight: "400" },
    { path: "./fonts/kanit-latin-500.woff2", weight: "500" },
    { path: "./fonts/kanit-latin-600.woff2", weight: "600" },
  ],
  variable: "--kanit-latin",
  display: "swap",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0, U+D, U+20-7E, U+A0-FF, U+131, U+152-153, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308-309, U+323, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215" }],
});

const kanitThai = localFont({
  src: [
    { path: "./fonts/kanit-thai-300.woff2", weight: "300" },
    { path: "./fonts/kanit-thai-400.woff2", weight: "400" },
    { path: "./fonts/kanit-thai-500.woff2", weight: "500" },
    { path: "./fonts/kanit-thai-600.woff2", weight: "600" },
  ],
  variable: "--kanit-thai",
  display: "swap",
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0, U+D, U+20, U+A0, U+2BC, U+303, U+331, U+E01-E3A, U+E3F-E5B" }],
});

// Body: Noto Sans Thai — loopless, even spacing, easy to read at small sizes.
const notoLatin = localFont({
  src: [{ path: "./fonts/noto-sans-thai-latin.woff2", weight: "100 900" }],
  variable: "--noto-latin",
  display: "swap",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0, U+D, U+20-7E, U+A0-A3, U+A5, U+A7-AB, U+AE-B0, U+B4, U+B6-B8, U+BA-BB, U+BF-FF, U+131, U+152-153, U+2BC, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308, U+200B, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2039-203A, U+20AC, U+2122, U+2212" }],
});

const notoThai = localFont({
  src: [{ path: "./fonts/noto-sans-thai-thai.woff2", weight: "100 900" }],
  variable: "--noto-thai",
  display: "swap",
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0, U+D, U+20, U+A0, U+2BC, U+2D7, U+303, U+331, U+E01-E3A, U+E3F-E5B, U+200B-200D, U+25CC" }],
});

const serif = localFont({
  src: [
    { path: "./fonts/instrument-serif.woff2", weight: "400", style: "normal" },
    { path: "./fonts/instrument-serif-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-serif",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

/** Put on <html>: defines every font variable. */
export const fontVariables = [kanitLatin, kanitThai, notoLatin, notoThai, serif].map((f) => f.variable).join(" ");
