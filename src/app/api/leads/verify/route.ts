import { NextRequest, NextResponse } from "next/server";
import { EmailVerifier } from "@/packages/email/compliance/email-verifier";

function verifyPhoneFormat(raw: string) {
  const cleaned = String(raw || "").replace(/[^0-9+]/g, "");
  const digits = cleaned.replace(/\D/g, "");
  const valid = digits.length >= 10 && digits.length <= 15;
  return {
    phone: raw,
    normalized: cleaned,
    valid,
    reason: valid ? "Valid E.164 / 10+ digit format" : "Invalid phone length (< 10 digits)"
  };
}

// POST /api/leads/verify - Verify emails (syntax + disposable + DNS MX) and/or phones
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const emails: string[] = Array.isArray(body?.emails)
      ? body.emails
      : body?.email
        ? [body.email]
        : [];
    const phones: string[] = Array.isArray(body?.phones)
      ? body.phones
      : body?.phone
        ? [body.phone]
        : [];

    if (emails.length === 0 && phones.length === 0) {
      return NextResponse.json({ error: "Provide email(s) or phone(s)" }, { status: 400 });
    }

    const emailResults = await Promise.all(emails.slice(0, 50).map((e) => EmailVerifier.verifyEmail(e)));
    const phoneResults = phones.slice(0, 50).map(verifyPhoneFormat);

    return NextResponse.json({
      count: emailResults.length,
      validCount: emailResults.filter((r) => r.valid).length,
      results: emailResults,
      phoneCount: phoneResults.length,
      validPhoneCount: phoneResults.filter((p) => p.valid).length,
      phoneResults
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Verification failed", details: err?.message }, { status: 500 });
  }
}
