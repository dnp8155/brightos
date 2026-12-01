import { NextRequest, NextResponse } from "next/server";
import { EmailVerifier } from "@/packages/email/compliance/email-verifier";

function isSafePublicUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const businessName = String(body?.businessName || "").trim();
    const websiteUrl = String(body?.websiteUrl || "").trim();

    const emailsSet = new Set<string>();
    let linkedinUrl: string | null = null;

    if (websiteUrl && isSafePublicUrl(websiteUrl)) {
      const base = (websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`).replace(/\/$/, "");
      const pagesToScan = [base, `${base}/contact`, `${base}/contact-us`, `${base}/about`];
      await Promise.all(
        pagesToScan.map(async (target) => {
          try {
            const res = await fetch(target, {
              signal: AbortSignal.timeout(4500),
              headers: { "User-Agent": "BrightLoopBot/1.0 (+https://brightlooptechnology.in)" }
            });
            if (res.ok) {
              const html = await res.text();
              const emailMatches = html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
              for (const e of emailMatches) {
                const lower = e.toLowerCase();
                if (!/\.(png|jpg|jpeg|gif|svg|webp|css|js)$/.test(lower)) {
                  emailsSet.add(lower);
                }
              }
              if (!linkedinUrl) {
                const liMatch = html.match(/https?:\/\/(www\.)?linkedin\.com\/(company|in)\/[a-zA-Z0-9_-]+/i);
                if (liMatch) linkedinUrl = liMatch[0];
              }
            }
          } catch {}
        })
      );
    }

    // Fallback: Serper Google Search for official LinkedIn company page
    if (!linkedinUrl && businessName && process.env.SERPER_API_KEY) {
      try {
        const sRes = await fetch("https://google.serper.dev/search", {
          method: "POST",
          headers: {
            "X-API-KEY": process.env.SERPER_API_KEY,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ q: `site:linkedin.com/company "${businessName}"`, num: 3 })
        });
        const sData = await sRes.json();
        const firstLi = (sData?.organic || []).find((o: any) => String(o.link || "").includes("linkedin.com/"));
        if (firstLi?.link) linkedinUrl = firstLi.link;
      } catch {}
    }

    // Smart Email Pattern Suggestion + DNS MX check when no public email was found on site
    const suggestedEmails: string[] = [];
    let hasMx = false;
    if (emailsSet.size === 0 && websiteUrl && isSafePublicUrl(websiteUrl)) {
      try {
        const u = new URL(websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`);
        const domain = u.hostname.replace(/^www\./, "").toLowerCase();
        if (domain && domain.includes(".")) {
          const mxCheck = await EmailVerifier.verifyEmail(`contact@${domain}`);
          hasMx = mxCheck.hasMx;
          if (hasMx) {
            suggestedEmails.push(`info@${domain}`, `contact@${domain}`, `hello@${domain}`, `sales@${domain}`);
          }
        }
      } catch {}
    }

    return NextResponse.json({
      emails: Array.from(emailsSet).slice(0, 10),
      suggestedEmails,
      hasMx,
      linkedinUrl
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Enrichment failed", details: err?.message }, { status: 500 });
  }
}
