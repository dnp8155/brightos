import { NextRequest, NextResponse } from "next/server";
import { EmailVerifier } from "@/packages/email/compliance/email-verifier";

const PLACEHOLDER_EMAILS = new Set([
  "you@email.com",
  "your@email.com",
  "email@example.com",
  "example@example.com",
  "test@test.com",
  "name@domain.com",
  "info@example.com"
]);

function isValidExtractedEmail(email: string): boolean {
  const lower = email.toLowerCase();
  if (PLACEHOLDER_EMAILS.has(lower)) return false;
  if (/\.(png|jpg|jpeg|gif|svg|webp|css|js)$/.test(lower)) return false;
  if (lower.endsWith("@example.com") || lower.endsWith("@example.org")) return false;
  return true;
}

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
                if (isValidExtractedEmail(e)) {
                  emailsSet.add(e.toLowerCase());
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

    // Firecrawl JS-rendered scrape fallback if plain fetch found no emails
    if (emailsSet.size === 0 && websiteUrl && isSafePublicUrl(websiteUrl) && process.env.FIRECRAWL_API_KEY) {
      try {
        const target = websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`;
        const fcRes = await fetch("https://api.firecrawl.dev/v1/scrape", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ url: target, formats: ["markdown", "links"] })
        });
        const fcData = await fcRes.json();
        const text = `${fcData?.data?.markdown || ""} ${(fcData?.data?.links || []).join(" ")}`;
        const matches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
        for (const m of matches) {
          const lower = m.toLowerCase();
          if (!/\.(png|jpg|jpeg|gif|svg|webp|css|js)$/.test(lower)) emailsSet.add(lower);
        }
        if (!linkedinUrl) {
          const liMatch = text.match(/https?:\/\/(www\.)?linkedin\.com\/(company|in)\/[a-zA-Z0-9_-]+/i);
          if (liMatch) linkedinUrl = liMatch[0];
        }
      } catch {}
    }

    // Fallback: Serper Google Search for official LinkedIn company page & decision maker
    let personLinkedin: string | null = null;
    let contactPersonName: string | null = null;
    let designation: string | null = null;

    if (businessName && process.env.SERPER_API_KEY) {
      try {
        const [compRes, personRes] = await Promise.all([
          !linkedinUrl
            ? fetch("https://google.serper.dev/search", {
                method: "POST",
                headers: { "X-API-KEY": process.env.SERPER_API_KEY, "Content-Type": "application/json" },
                body: JSON.stringify({ q: `site:linkedin.com/company "${businessName}"`, num: 3 })
              }).then((r) => r.json()).catch(() => null)
            : Promise.resolve(null),
          fetch("https://google.serper.dev/search", {
            method: "POST",
            headers: { "X-API-KEY": process.env.SERPER_API_KEY, "Content-Type": "application/json" },
            body: JSON.stringify({ q: `site:linkedin.com/in "${businessName}" (owner OR founder OR ceo OR director)`, num: 3 })
          }).then((r) => r.json()).catch(() => null)
        ]);

        if (!linkedinUrl && compRes?.organic) {
          const firstLi = compRes.organic.find((o: any) => String(o.link || "").includes("linkedin.com/company"));
          if (firstLi?.link) linkedinUrl = firstLi.link;
        }
        if (personRes?.organic) {
          const firstPerson = personRes.organic.find((o: any) => String(o.link || "").includes("linkedin.com/in"));
          if (firstPerson?.link) {
            personLinkedin = firstPerson.link;
            const titleParts = String(firstPerson.title || "").split(/\s*[-–|]\s*/);
            if (titleParts[0]) contactPersonName = titleParts[0].trim();
            if (titleParts[1]) designation = titleParts[1].trim();
          }
        }

        // Also search Google snippets for publicly indexed email if website scan found none
        if (emailsSet.size === 0) {
          const emailSearch = await fetch("https://google.serper.dev/search", {
            method: "POST",
            headers: { "X-API-KEY": process.env.SERPER_API_KEY, "Content-Type": "application/json" },
            body: JSON.stringify({ q: `"${businessName}" email "@"`, num: 5 })
          }).then((r) => r.json()).catch(() => null);

          for (const item of emailSearch?.organic || []) {
            const text = `${item.title || ""} ${item.snippet || ""}`;
            const matches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
            for (const m of matches) {
              emailsSet.add(m.toLowerCase());
            }
          }
        }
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

    let sortedEmails = Array.from(emailsSet);
    if (websiteUrl) {
      try {
        const host = new URL(websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`).hostname
          .replace(/^www\./, "")
          .toLowerCase();
        sortedEmails = sortedEmails.sort((a, b) => {
          const aMatch = a.endsWith(`@${host}`) ? 0 : 1;
          const bMatch = b.endsWith(`@${host}`) ? 0 : 1;
          return aMatch - bMatch;
        });
      } catch {}
    }

    return NextResponse.json({
      emails: sortedEmails.slice(0, 10),
      suggestedEmails,
      hasMx,
      linkedinUrl,
      personLinkedin,
      contactPersonName,
      designation
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Enrichment failed", details: err?.message }, { status: 500 });
  }
}
