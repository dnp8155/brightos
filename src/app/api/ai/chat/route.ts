import { NextRequest, NextResponse } from "next/server";
import { generateAICompletion } from "@/lib/ai-client";
import { createClient } from "@supabase/supabase-js";

async function getLiveContext(): Promise<string> {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return "";
    const admin = createClient(url, key);
    const [{ count: leadsCount }, { count: eventsCount }, { count: projectsCount }] = await Promise.all([
      admin.from("leads").select("id", { count: "exact", head: true }),
      admin.from("email_events").select("id", { count: "exact", head: true }),
      admin.from("projects").select("id", { count: "exact", head: true }).like("id", "proj_%")
    ]);
    return `\nLive Workspace Stats: Total Leads in Supabase = ${leadsCount ?? 0}, Total Email Events = ${eventsCount ?? 0}, Active Client Projects = ${projectsCount ?? 0}.`;
  } catch {
    return "";
  }
}

const BASE_PROMPT = `You are BrightLoop AI Assistant, the internal AI copilot for BrightLoop Technology (brightlooptechnology.in).
You help the team with Lead Discovery (Serper, Yelp, Auto-Enrich), Website Audits, AI Email Studio, Campaigns (Resend), 10-Stage CRM, Branded Proposal PDFs, INR Payment Links, and Client Projects.
Be concise, practical, and support English and Hinglish/Hindi.`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message = String(body?.message || "").trim();
    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const liveContext = await getLiveContext();
    const reply = await generateAICompletion(message, `${BASE_PROMPT}${liveContext}`);
    if (!reply) {
      return NextResponse.json({
        reply:
          `AI Gateway could not respond right now. Key present: ${Boolean(process.env.AI_GATEWAY_API_KEY)}.${liveContext}`
      });
    }

    return NextResponse.json({ reply });
  } catch (err: any) {
    return NextResponse.json({ error: "Chat failed", details: err?.message }, { status: 500 });
  }
}
