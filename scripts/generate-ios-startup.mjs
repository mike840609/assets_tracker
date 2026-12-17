// Run with Node 24 after changing the app mark, launch colors, or device list.
// Keep generated images static so iOS can fetch them before login, even on a cold server.
import { mkdir, readFile } from "node:fs/promises";
import sharp from "sharp";
import { iosStartupImages, startupColors } from "../src/lib/ios-startup.ts";

const icon = await readFile(new URL("../src/app/icon.svg", import.meta.url));
await mkdir("public/icons/startup", { recursive: true });

for (const { width, height, theme, scale, url } of iosStartupImages) {
  const mark = await sharp(icon, { density: 72 * scale * 2 })
    .resize(64 * scale)
    .png()
    .toBuffer();
  await sharp({ create: { width, height, channels: 3, background: startupColors[theme] } })
    .composite([{ input: mark, gravity: "centre" }])
    .removeAlpha()
    .png({ palette: true, colours: 64, dither: 0, compressionLevel: 9 })
    .toFile(`public${url}`);
}
