// What a 6-digit email code was requested for. A code is only accepted for
// the purpose it was sent for, so a PIN reset code can never change a password.
export type OtpPurpose = "password" | "pin";

export function parseOtpPurpose(value: unknown): OtpPurpose | null {
  if (value === undefined || value === null || value === "") return "password";
  return value === "password" || value === "pin" ? value : null;
}

export function otpEmailCopy(purpose: OtpPurpose) {
  return purpose === "pin"
    ? {
        subject: "PIN Reset Code - Ramadan Data",
        heading: "PIN Reset",
        intro: "You requested to reset your 4-digit PIN. Use the code below to complete the process:",
      }
    : {
        subject: "Password Reset Code - Ramadan Data",
        heading: "Password Reset",
        intro: "You requested to reset your password. Use the code below to complete the process:",
      };
}
