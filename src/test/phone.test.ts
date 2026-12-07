import { describe, it, expect } from "vitest";
import { normalizePhoneNumber } from "../lib/phone";

describe("normalizePhoneNumber", () => {
  it("should normalize valid 10-digit number with default country code (+91)", () => {
    expect(normalizePhoneNumber("9876543210")).toBe("+919876543210");
  });

  it("should handle phone numbers starting with +", () => {
    expect(normalizePhoneNumber("+15551234567")).toBe("+15551234567");
  });

  it("should handle phone numbers starting with 00", () => {
    expect(normalizePhoneNumber("0015551234567")).toBe("+15551234567");
  });

  it("should handle local numbers with leading 0", () => {
    expect(normalizePhoneNumber("09876543210")).toBe("+919876543210");
  });

  it("should remove non-digit characters", () => {
    expect(normalizePhoneNumber("(987) 654-3210")).toBe("+919876543210");
    expect(normalizePhoneNumber("+1 (555) 123-4567")).toBe("+15551234567");
  });

  it("should return null for invalid phone numbers", () => {
    expect(normalizePhoneNumber("12345")).toBeNull();
    expect(normalizePhoneNumber("abcdefghijk")).toBeNull();
    expect(normalizePhoneNumber("12345678901234567890")).toBeNull();
  });
});
