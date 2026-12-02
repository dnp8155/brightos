import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export const inMemoryCampaigns: any[] = [];

export async function GET() {
  const admin = getSupabaseAdmin();
  if (admin) {
    try {
      const { data, error } = await admin.from("campaigns").select("*").order("created_at", { ascending: false });
      if (!error && data) return NextResponse.json({ campaigns: data });
    } catch {}
  }
  return NextResponse.json({ campaigns: inMemoryCampaigns });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const camp = {
      id: body.id || `camp_${Date.now()}`,
      name: String(body.name || "Untitled Campaign"),
      target_industry: String(body.targetIndustry || "General"),
      audience_size: Number(body.audienceSize || 50),
      status: String(body.status || "Draft"),
      created_at: new Date().toISOString()
    };
    inMemoryCampaigns.unshift(camp);
    const admin = getSupabaseAdmin();
    if (admin) await admin.from("campaigns").upsert(camp);
    return NextResponse.json({ campaign: camp }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to create campaign" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, status, name } = body;
    const admin = getSupabaseAdmin();
    if (admin && id) {
      await admin.from("campaigns").update({ ...(status ? { status } : {}), ...(name ? { name } : {}) }).eq("id", id);
    }
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to update campaign" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    const admin = getSupabaseAdmin();
    if (admin) await admin.from("campaigns").delete().eq("id", id);
    return NextResponse.json({ deleted: true, id });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to delete campaign" }, { status: 500 });
  }
}
