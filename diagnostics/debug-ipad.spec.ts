import "detox";
import { deepStrictEqual, strictEqual } from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";

const DIAGNOSTICS = "e2e/artifacts/debug-ipad";
const IMAGES = `${DIAGNOSTICS}/images`;
const LANDSCAPE_POINTS = { width: 1376, height: 1032 };
const LANDSCAPE_PIXELS = { width: 2752, height: 2064 };
const SIDEWAYS_PIXELS = { width: 2064, height: 2752 };
const LAYOUT_TIMEOUT_MS = 20000;
const LAYOUT_POLL_MS = 250;
const exec = promisify(execFile);

interface Size {
  width: number;
  height: number;
}

interface Raster extends Size {
  data: Buffer;
  depth: number;
}

// Already pinned by the app's package-lock.json
const {
  PNG,
}: {
  PNG: {
    sync: {
      read(data: Buffer): Raster;
      write(image: Omit<Raster, "depth">): Buffer;
    };
  };
} = require("pngjs");

type Layout = ReturnType<typeof readLayout>;

function readLayout(xml: string) {
  // Detox emits some unescaped accessibility labels; read only the relevant tags
  const window =
    [...xml.matchAll(/<UIWindow\b[^>]*>[\s\S]*?<\/UIWindow>/g)].find(([tag]) =>
      tag.includes(' id="onboarding-light"'),
    )?.[0] ?? "";
  const sizeOf = (tag: string | undefined) => {
    if (!tag?.includes('visibility="visible"')) return undefined;
    const width = /\swidth="([\d.]+)"/.exec(tag)?.[1];
    const height = /\sheight="([\d.]+)"/.exec(tag)?.[1];
    return width && height
      ? { width: Number(width), height: Number(height) }
      : undefined;
  };
  return {
    window: sizeOf(/<UIWindow\b[^>]*>/.exec(window)?.[0]),
    rootView: sizeOf(
      /<RCTSurfaceHostingProxyRootView\b[^>]*>/.exec(window)?.[0],
    ),
    onboardingView: sizeOf(
      /<RCTViewComponentView\b[^>]*\sid="onboarding-light"[^>]*>/.exec(
        window,
      )?.[0],
    ),
  };
}

function matches(actual: Size | undefined, expected: Size) {
  return actual?.width === expected.width && actual.height === expected.height;
}

function isLandscape(layout: Layout) {
  return (
    matches(layout.window, LANDSCAPE_POINTS) &&
    matches(layout.rootView, LANDSCAPE_POINTS) &&
    matches(layout.onboardingView, LANDSCAPE_POINTS)
  );
}

async function waitForLandscape() {
  const deadline = performance.now() + LAYOUT_TIMEOUT_MS;
  let previousMatch = false;
  do {
    const xml = await device.generateViewHierarchyXml();
    const layout = readLayout(xml);
    await writeFile(`${DIAGNOSTICS}/layout-last.xml`, xml);
    await writeFile(
      `${DIAGNOSTICS}/layout-last.json`,
      JSON.stringify(layout, null, 2),
    );
    const match = isLandscape(layout);
    if (match && previousMatch) return;
    previousMatch = match;
    await delay(LAYOUT_POLL_MS);
  } while (performance.now() < deadline);
  throw new Error(
    "Window, root and onboarding did not stabilize at 1376 × 1032 points",
  );
}

function rotateCounterclockwise(source: Raster) {
  strictEqual(
    source.depth,
    8,
    "Expected an 8-bit PNG; refusing bit-depth conversion",
  );
  const { width, height } = source;
  const data = Buffer.alloc(source.data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      const to = ((width - 1 - x) * height + y) * 4;
      data.writeUInt32BE(source.data.readUInt32BE(from), to);
    }
  }
  const output = PNG.sync.write({ width: height, height: width, data });
  deepStrictEqual(
    PNG.sync.read(output).data,
    data,
    "PNG encoding changed the rotated pixels",
  );
  return output;
}

it("compares the three native screenshot APIs in the same landscape app", async () => {
  const udid = device.id;
  strictEqual(udid, process.env["DEBUG_IPAD_UDID"]);
  await mkdir(IMAGES, { recursive: true });
  await writeFile(`${DIAGNOSTICS}/detox-udid.txt`, `${udid}\n`);
  const run = (command: string, ...args: string[]) =>
    exec(command, args, { timeout: 10000 });

  const commands = {
    detox: async (path: string) =>
      copyFile(await device.takeScreenshot("onboarding"), path),
    simctl: async (path: string) => {
      await run("xcrun", "simctl", "io", udid, "screenshot", path);
    },
    idb: async (path: string) => {
      await run("idb", "screenshot", path, "--udid", udid);
    },
  };
  const report = [
    "### Variant C: Screenshot API comparison",
    "",
    "SpringBoard workarounds enabled · `UIRequiresFullScreen` absent · idb `LANDSCAPE_LEFT`",
    "",
    "| API | Window (pt) | Root view (pt) | Onboarding (pt) | Raw PNG (px) | SHA-256 |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  const format = (size: Size | undefined) =>
    size ? `${size.width} × ${size.height}` : "—";
  const captures: { api: string; path: string; size: Size }[] = [];
  const errors: string[] = [];
  try {
    await device.launchApp({
      resetAppState: true,
      launchArgs: {
        testDarkMode: false,
        testHideStatusBar: true,
        testLanguage: "en",
      },
    });
    await run("idb", "rotation", "LANDSCAPE_LEFT", "--udid", udid);
    await waitFor(element(by.id("serverScreenTitle")))
      .toHaveText("Welcome")
      .withTimeout(15000);
    await waitForLandscape();
    for (const [api, capture] of Object.entries(commands)) {
      let layout: Layout | undefined;
      try {
        const xml = await device.generateViewHierarchyXml();
        layout = readLayout(xml);
        await writeFile(`${DIAGNOSTICS}/${api}-before.xml`, xml);
        await writeFile(
          `${DIAGNOSTICS}/${api}-before.json`,
          JSON.stringify(layout, null, 2),
        );
        strictEqual(
          isLandscape(layout),
          true,
          `Lost landscape layout before ${api} capture`,
        );
        const path = `${IMAGES}/ipad-${api}-raw.png`;
        await capture(path);
        const bytes = await readFile(path);
        const { width, height } = PNG.sync.read(bytes);
        const size = { width, height };
        captures.push({ api, path, size });
        report.push(
          `| ${api} | ${format(layout.window)} | ${format(layout.rootView)} | ${format(layout.onboardingView)} | ${format(size)} | \`${createHash("sha256").update(bytes).digest("hex")}\` |`,
        );
      } catch (error) {
        errors.push(api);
        report.push(
          `| ${api} | ${format(layout?.window)} | ${format(layout?.rootView)} | ${format(layout?.onboardingView)} | Capture failed | — |`,
        );
        await writeFile(`${DIAGNOSTICS}/${api}.error.txt`, String(error));
      }
    }
    const final = `${IMAGES}/ipad-final.png`;
    const native = captures.filter(({ size }) =>
      matches(size, LANDSCAPE_PIXELS),
    );
    if (native.length) {
      await copyFile(native[0]!.path, final);
      report.push(
        "",
        `Native-size candidates: ${native.map(({ api }) => api).join(", ")}. Final candidate: ${native[0]!.api} (unchanged).`,
      );
    } else if (
      captures.length === Object.keys(commands).length &&
      captures.every(({ size }) => matches(size, SIDEWAYS_PIXELS))
    ) {
      // The reference C run showed that Detox stores this landscape view 90° clockwise
      const detox = PNG.sync.read(
        await readFile(`${IMAGES}/ipad-detox-raw.png`),
      );
      await writeFile(final, rotateCounterclockwise(detox));
      report.push(
        "",
        "Final candidate: Detox, 90° counterclockwise pixel permutation. All three APIs returned portrait-sized rasters after verified landscape layout.",
      );
    } else {
      throw new Error(
        "No native-size candidate and the three APIs did not all return the known sideways raster size",
      );
    }
    const { width, height } = PNG.sync.read(await readFile(final));
    deepStrictEqual({ width, height }, LANDSCAPE_PIXELS);
    report.push(
      `Final PNG: **${format({ width, height })} pixels**. Check all raw images and the final candidate visually for upright content without Dock or window chrome.`,
    );
    strictEqual(
      errors.length,
      0,
      `Incomplete API comparison: ${errors.join(", ")}`,
    );
  } catch (error) {
    report.push(
      "",
      `**Comparison incomplete:** ${String(error).split("\n")[0]}`,
    );
    throw error;
  } finally {
    await writeFile(`${DIAGNOSTICS}/result.md`, `${report.join("\n")}\n`);
  }
}, 120000);
