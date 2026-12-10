import { NextRequest, NextResponse } from "next/server";
import { generateAICompletion } from "@/lib/ai-client";

const SYSTEM_PROMPT = `You are BrightLoop AI Assistant, the internal AI copilot for BrightLoop Technology (brightlooptechnology.in).
You help the team with:
- Lead Discovery (Serper Google Places, Yelp Places, Auto-Enrich Emails & LinkedIn, DNS MX Verification)
- Website Audits & AI Email Studio
- Campaigns (Resend live dispatch) & Automated Follow-ups
- 10-Stage Supabase CRM, Branded Proposal PDFs, INR Razorpay/UPI Payment Links, 1-Click WhatsApp Pitch
- Client Projects (Milestones, Hosting/Database Expenses, Net Profit)
Be concise, practical, and helpful. Support English and Hinglish/Hindi.`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message = String(body?.message || "").trim();
    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const reply = await generateAICompletion(message, SYSTEM_PROMPT);
    if (!reply) {
      return NextResponse.json({
        reply:
          "AI Gateway key (AI_GATEWAY_API_KEY) is not configured yet in Vercel, or the model is temporarily unavailable. Add AI_GATEWAY_API_KEY in Vercel Environment Variables and redeploy."
      });
    }

    return NextResponse.json({ reply });
  } catch (err: any) {
    return NextResponse.json({ error: "Chat failed", details: err?.message }, { status: 500 });
  }
}
