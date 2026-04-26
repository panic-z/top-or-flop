// @vitest-environment node
import { describe, expect, it } from "vitest";
import config from "../vite.config";

describe("vite config", () => {
  it("builds assets for the shared CyberShiba subpath", () => {
    expect(config.base).toBe("/top-or-flop/");
  });
});
