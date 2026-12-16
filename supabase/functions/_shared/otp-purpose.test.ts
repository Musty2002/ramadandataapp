import { describe, expect, test } from "bun:test";
import { otpEmailCopy, parseOtpPurpose } from "./otp-purpose.ts";

describe("parseOtpPurpose", () => {
  test("a request without a purpose is a password reset", () => {
    expect(parseOtpPurpose(undefined)).toBe("password");
  });
  test("accepts pin and password", () => {
    expect(parseOtpPurpose("pin")).toBe("pin");
    expect(parseOtpPurpose("password")).toBe("password");
  });
  test("rejects anything else", () => {
    expect(parseOtpPurpose("admin")).toBeNull();
    expect(parseOtpPurpose(1)).toBeNull();
  });
});

test("the PIN email says PIN, not password", () => {
  expect(otpEmailCopy("pin").subject).toContain("PIN");
  expect(otpEmailCopy("password").subject).toContain("Password");
});
