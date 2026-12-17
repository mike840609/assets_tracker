// iOS selects a portrait launch PNG by CSS screen size and device pixel ratio.
// It only knows the OS appearance before the web app can read local preferences.
const screens = [
  [320, 568, 2],
  [375, 667, 2],
  [414, 736, 3],
  [375, 812, 3],
  [414, 896, 2],
  [414, 896, 3],
  [390, 844, 3],
  [428, 926, 3],
  [393, 852, 3],
  [430, 932, 3],
  [402, 874, 3],
  [440, 956, 3],
  [420, 912, 3],
] as const;

export const startupColors = { light: "#f9fafb", dark: "#000d0e" };

export const iosStartupImages = screens.flatMap(([width, height, scale]) =>
  (["light", "dark"] as const).map((theme) => ({
    width: width * scale,
    height: height * scale,
    scale,
    theme,
    url: `/icons/startup/${width * scale}x${height * scale}-${theme}.png`,
    media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: portrait) and (prefers-color-scheme: ${theme})`,
  })),
);
