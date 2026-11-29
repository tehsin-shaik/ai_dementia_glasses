import { expect, test, type Route } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import QRCode from "qrcode";

// Chrome's fake camera can play a Y4M file, so the wearer's "What is this?"
// button is exercised against a real decoded QR label rather than a stub.
const LABEL = "memorycue:object:0123456789abcdef";
const QR_VIDEO = join(tmpdir(), "memorycue-qr-label.y4m");

function writeQrVideo(path: string, value: string) {
  const width = 640;
  const height = 480;
  const code = QRCode.create(value, { errorCorrectionLevel: "M" });
  const size = code.modules.size;
  const scale = Math.floor(360 / size);
  const originX = Math.floor((width - size * scale) / 2);
  const originY = Math.floor((height - size * scale) / 2);
  const y = Buffer.alloc(width * height, 235);
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (!code.modules.get(row, col)) continue;
      for (let dy = 0; dy < scale; dy += 1) {
        const start = (originY + row * scale + dy) * width + originX + col * scale;
        y.fill(16, start, start + scale);
      }
    }
  }
  const uv = Buffer.alloc((width * height) / 2, 128);
  const header = Buffer.from(`YUV4MPEG2 W${width} H${height} F30:1 Ip A1:1 C420jpeg\n`);
  const frame = Buffer.concat([Buffer.from("FRAME\n"), y, uv]);
  writeFileSync(path, Buffer.concat([header, ...Array.from({ length: 10 }, () => frame)]));
}

mkdirSync(tmpdir(), { recursive: true });
writeQrVideo(QR_VIDEO, LABEL);

test.use({
  launchOptions: {
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      `--use-file-for-fake-video-capture=${QR_VIDEO}`,
    ],
  },
});

async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: "application/json",
    headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
    body: JSON.stringify(body),
  });
}

async function fulfillPreflight(route: Route) {
  if (route.request().method() !== "OPTIONS") return false;
  await route.fulfill({
    status: 204,
    headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
      "access-control-allow-headers": "*",
    },
  });
  return true;
}

test("the glasses read a QR label and only answer from the wearer's saved object", async ({ page }) => {
  const scans: Array<{ label: string; language: string; user: string | undefined }> = [];
  await page.route("**/api/**", async (route) => {
    if (await fulfillPreflight(route)) return;
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/api/objects/scan" && request.method() === "POST") {
      const body = JSON.parse(request.postData() ?? "{}");
      scans.push({ label: body.label, language: body.language, user: request.headers()["x-memorycue-user-id"] });
      if (body.label !== LABEL) {
        return fulfillJson(route, { recognized: false, answer: "This label is not one of your saved objects." });
      }
      return fulfillJson(route, {
        recognized: true,
        object_id: 7,
        name: "keys",
        notes: null,
        answer: "This is your keys. Last recorded on the kitchen counter at 10:18 AM.",
        last_location: "kitchen counter",
        source_ids: ["important_object:7"],
      });
    }
    if (path === "/api/modules") {
      return fulfillJson(route, [
        { key: "recognition", name: "Familiar faces and labelled objects", description: "", availability: "browser", enabled: true },
      ]);
    }
    if (path === "/api/cues") {
      return fulfillJson(route, { cues: [] });
    }
    return fulfillJson(route, { detail: "Not found" }, 404);
  });

  await page.goto("/app");
  await page.getByRole("button", { name: "Start camera" }).click();
  await expect(page.getByText("Camera active", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Who is this?" })).toBeVisible();
  await page.getByRole("button", { name: "What is this?" }).click();

  await expect(page.getByText("This is your keys. Last recorded on the kitchen counter at 10:18 AM.")).toBeVisible();
  expect(scans).toHaveLength(1);
  expect(scans[0]).toMatchObject({ label: LABEL, language: "en" });
  expect(scans[0].user).toBeTruthy();
});

test("recognition buttons disappear when the caregiver switches the module off", async ({ page }) => {
  await page.route("**/api/**", async (route) => {
    if (await fulfillPreflight(route)) return;
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/modules") {
      return fulfillJson(route, [
        { key: "recognition", name: "Familiar faces and labelled objects", description: "", availability: "browser", enabled: false },
        { key: "zoom", name: "Zoom in and out", description: "", availability: "browser", enabled: true },
      ]);
    }
    if (path === "/api/cues") {
      return fulfillJson(route, { cues: [] });
    }
    return fulfillJson(route, { detail: "Not found" }, 404);
  });

  await page.goto("/app");
  await page.getByRole("button", { name: "Start camera" }).click();
  await expect(page.getByText("Camera active", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Capture image" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Who is this?" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "What is this?" })).toHaveCount(0);
});

test("caregivers can open a printable QR label for each important object", async ({ page }) => {
  await page.route("**/api/caregiver/**", async (route) => {
    if (await fulfillPreflight(route)) return;
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/caregiver/patients") {
      return fulfillJson(route, [{ user_id: 1, name: "Alex", preferred_name: "Alex", role: "primary", can_manage_profile: true, can_manage_people: true, can_manage_schedule: true, can_manage_objects: true, can_manage_notes: true }]);
    }
    if (path.endsWith("/objects")) {
      return fulfillJson(route, [{ id: 7, name: "keys", notes: null, label_value: LABEL }]);
    }
    if (path.endsWith("/profile")) {
      return fulfillJson(route, { user_id: 1, preferred_name: "Alex", short_bio: null, home_context: null, response_style: null });
    }
    return fulfillJson(route, []);
  });

  await page.goto("/caregiver");
  await page.getByRole("button", { name: "Important objects", exact: true }).click();
  await page.getByText("QR label", { exact: true }).click();
  const image = page.getByRole("img", { name: "QR label for keys" });
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute("src", /^data:image\/png/);
});
