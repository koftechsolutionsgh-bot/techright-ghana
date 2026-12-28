import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ADSENSE_CLIENT, adSlot } from "@/lib/ads";

test("ads are off unless a real ad unit number is set", () => {
  for (const v of [undefined, "", " ", "true", "12", "123456x", "ca-pub-7675898799662037"]) {
    if (v === undefined) delete process.env.ADSENSE_SLOT; else process.env.ADSENSE_SLOT = v;
    assert.equal(adSlot(), null, String(v));
  }
  process.env.ADSENSE_SLOT = " 1234567890 ";
  assert.equal(adSlot(), "1234567890");
  delete process.env.ADSENSE_SLOT;
});

test("ads.txt names the same account as the ad code", () => {
  const line = readFileSync(new URL("../public/ads.txt", import.meta.url), "utf8").trim();
  assert.equal(line, `google.com, ${ADSENSE_CLIENT.replace("ca-", "")}, DIRECT, f08c47fec0942fa0`);
});
