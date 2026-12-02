import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export interface ProjectMilestone {
  id: string;
  title: string;
  done: boolean;
}

export interface ClientProject {
  id: string;
  dealId?: string;
  clientName: string;
  contactName: string;
  contactEmail: string;
  service: string;
  totalInr: number;
  advancePaidInr: number;
  hostingInr?: number;
  databaseInr?: number;
  otherExpenseInr?: number;
  paymentTerms: string;
  status: "Onboarding" | "In Progress" | "QA & Review" | "Completed";
  deadline: string;
  milestones: ProjectMilestone[];
  createdAt: string;
}

export const inMemoryProjects: ClientProject[] = [];

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

const DEFAULT_MILESTONES: ProjectMilestone[] = [
  { id: "m1", title: "Kickoff & Scope Sign-off", done: true },
  { id: "m2", title: "UI/UX & Architecture", done: false },
  { id: "m3", title: "Core Development", done: false },
  { id: "m4", title: "QA Testing & Client Review", done: false },
  { id: "m5", title: "Production Launch & Handover", done: false }
];

export async function GET() {
  const admin = getSupabaseAdmin();
  if (admin) {
    try {
      const { data, error } = await admin
        .from("projects")
        .select("*")
        .like("id", "proj_%")
        .order("created_at", { ascending: false });
      if (!error && data) {
        return NextResponse.json({ projects: data });
      }
    } catch {}
  }
  return NextResponse.json({ projects: inMemoryProjects });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const project: ClientProject = {
      id: `proj_${Date.now()}`,
      dealId: body.dealId,
      clientName: String(body.clientName || "Client"),
      contactName: String(body.contactName || "Decision Maker"),
      contactEmail: String(body.contactEmail || ""),
      service: String(body.service || "Next.js & Automation"),
      totalInr: Number(body.totalInr || 25000),
      advancePaidInr: Number(body.advancePaidInr || 0),
      paymentTerms: String(body.paymentTerms || "50% Advance, 50% on Delivery"),
      status: "Onboarding",
      deadline: String(body.deadline || new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10)),
      milestones: body.milestones || DEFAULT_MILESTONES.map((m) => ({ ...m })),
      createdAt: new Date().toISOString()
    };

    inMemoryProjects.unshift(project);
    const admin = getSupabaseAdmin();
    if (admin) {
      await admin.from("projects").insert({
        id: project.id,
        deal_id: project.dealId || null,
        client_name: project.clientName,
        contact_name: project.contactName,
        contact_email: project.contactEmail,
        service: project.service,
        total_inr: project.totalInr,
        advance_paid_inr: project.advancePaidInr,
        payment_terms: project.paymentTerms,
        status: project.status,
        deadline: project.deadline,
        milestones: project.milestones,
        created_at: project.createdAt
      });
    }

    return NextResponse.json({ project }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to create project", details: err?.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, milestones, advancePaidInr, hostingInr, databaseInr, otherExpenseInr, paymentTerms, status } = body;
    const idx = inMemoryProjects.findIndex((p) => p.id === id);
    if (idx !== -1) {
      if (milestones) inMemoryProjects[idx].milestones = milestones;
      if (advancePaidInr !== undefined) inMemoryProjects[idx].advancePaidInr = Number(advancePaidInr);
      if (hostingInr !== undefined) inMemoryProjects[idx].hostingInr = Number(hostingInr);
      if (databaseInr !== undefined) inMemoryProjects[idx].databaseInr = Number(databaseInr);
      if (otherExpenseInr !== undefined) inMemoryProjects[idx].otherExpenseInr = Number(otherExpenseInr);
      if (paymentTerms) inMemoryProjects[idx].paymentTerms = paymentTerms;
      if (status) inMemoryProjects[idx].status = status;
    }

    const admin = getSupabaseAdmin();
    if (admin && id) {
      await admin
        .from("projects")
        .update({
          ...(milestones ? { milestones } : {}),
          ...(advancePaidInr !== undefined ? { advance_paid_inr: Number(advancePaidInr) } : {}),
          ...(hostingInr !== undefined ? { hosting_inr: Number(hostingInr) } : {}),
          ...(databaseInr !== undefined ? { database_inr: Number(databaseInr) } : {}),
          ...(otherExpenseInr !== undefined ? { other_expense_inr: Number(otherExpenseInr) } : {}),
          ...(paymentTerms ? { payment_terms: paymentTerms } : {}),
          ...(status ? { status } : {})
        })
        .eq("id", id);
    }

    return NextResponse.json({ ok: true, project: idx !== -1 ? inMemoryProjects[idx] : null });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to update project", details: err?.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    const idx = inMemoryProjects.findIndex((p) => p.id === id);
    if (idx !== -1) inMemoryProjects.splice(idx, 1);
    const admin = getSupabaseAdmin();
    if (admin) await admin.from("projects").delete().eq("id", id);
    return NextResponse.json({ deleted: true, id });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to delete project", details: err?.message }, { status: 500 });
  }
}
