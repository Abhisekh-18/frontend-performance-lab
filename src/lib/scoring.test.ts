import { describe, expect, it } from "vitest";
import { categoryScore, grade, scoreAll } from "./scoring";
import { isPrivateIp } from "./fetchPage";
import type { Check } from "./types";

const mk = (category: Check["category"], status: Check["status"], weight: Check["weight"]): Check => ({
  id: `${category}-${status}-${weight}`, category, title: "t", status, weight, detail: "d", fix: "f",
});

describe("scoring", () => {
  it("all passes = 100, all fails = 0", () => {
    expect(categoryScore([mk("seo", "pass", 3), mk("seo", "pass", 1)], "seo")).toBe(100);
    expect(categoryScore([mk("seo", "fail", 3)], "seo")).toBe(0);
  });

  it("weights checks by impact and counts warn as half", () => {
    // (3*1 + 1*0.5) / 4 = 87.5 -> 88
    expect(categoryScore([mk("performance", "pass", 3), mk("performance", "warn", 1)], "performance")).toBe(88);
  });

  it("overall is the mean of the three categories", () => {
    const scores = scoreAll([
      mk("performance", "pass", 1),
      mk("accessibility", "warn", 1),
      mk("seo", "fail", 1),
    ]);
    expect(scores).toEqual({ performance: 100, accessibility: 50, seo: 0, overall: 50 });
  });

  it("grades bands", () => {
    expect(grade(95)).toBe("Excellent");
    expect(grade(80)).toBe("Good");
    expect(grade(60)).toBe("Needs work");
    expect(grade(20)).toBe("Poor");
  });
});

describe("SSRF guard", () => {
  it("blocks private and loopback addresses", () => {
    for (const ip of ["127.0.0.1", "10.0.0.5", "172.16.1.1", "192.168.1.1", "169.254.169.254", "::1", "fe80::1"]) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
  });
  it("allows public addresses", () => {
    for (const ip of ["93.184.216.34", "8.8.8.8", "172.32.0.1"]) {
      expect(isPrivateIp(ip), ip).toBe(false);
    }
  });
});
