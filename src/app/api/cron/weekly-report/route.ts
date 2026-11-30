import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { ResendProvider } from "@/packages/email/providers/resend-provider";

// GET / POST /api/cron/weekly-report - Sends weekly executive summary to admin
async function runWeeklyReport(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return NextResponse.json({ sent: false, message: "Supabase not configured" });
  }

  const admin = createClient(url, key);
  const [{ data: leads }, { data: events }, { data: replies }] = await Promise.all([
    admin.from("leads").select("id, status, deal_value"),
    admin.from("email_events").select("id, event_type"),
    admin.from("inbox_messages").select("id")
  ]);

  const totalLeads = leads?.length || 0;
  const wonDeals = (leads || []).filter((l: any) => l.status === "Won");
  const wonInr = wonDeals.reduce((s: number, l: any) => s + Number(l.deal_value || 0), 0);
  const sentEmails = (events || []).filter((e: any) => e.event_type === "sent").length;
  const totalReplies = replies?.length || 0;

  const fromEmail = process.env.OUTREACH_FROM_EMAIL || "outreach@dipakpatel.site";
  const adminEmail = "contact@dipakpatel.site";

  const res = await ResendProvider.sendEmail({
    to: adminEmail,
    from: fromEmail,
    fromName: "BrightLoop AI Reports",
    subject: `Weekly Executive Summary: ${totalLeads} Leads | ₹${wonInr.toLocaleString("en-IN")} Won`,
    htmlBody: `
      <div style="font-family:system-ui,sans-serif;color:#18181b;max-width:560px">
        <h2>BrightLoop AI — Weekly Executive Summary</h2>
        <ul>
          <li><strong>Total Leads in Pipeline:</strong> ${totalLeads}</li>
          <li><strong>Emails Sent:</strong> ${sentEmails}</li>
          <li><strong>Replies Received:</strong> ${totalReplies}</li>
          <li><strong>Won Deals:</strong> ${wonDeals.length} (₹${wonInr.toLocaleString("en-IN")} INR)</li>
        </ul>
      </div>
    `,
    textBody: `Weekly Summary: ${totalLeads} leads, ${sentEmails} emails sent, ${totalReplies} replies, ${wonDeals.length} won deals (₹${wonInr} INR).`,
    unsubscribeUrl: "https://brightos.vercel.app/settings",
    recipientId: "admin",
    campaignId: "weekly_report",
    idempotencyKey: `weekly_${new Date().toISOString().slice(0, 10)}`
  });

  return NextResponse.json({ sent: res.success, provider: res.provider, error: res.error });
}

export async function GET(req: NextRequest) {
  return runWeeklyReport(req);
}

export async function POST(req: NextRequest) {
  return runWeeklyReport(req);
}
