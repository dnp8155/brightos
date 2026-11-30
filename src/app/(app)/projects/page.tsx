"use client";

import React, { useEffect, useState } from "react";
import { TopHeader } from "@/components/top-header";
import { Briefcase, CheckCircle2, Circle, FileText, IndianRupee } from "lucide-react";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("All");

  const loadProjects = async () => {
    try {
      const res = await fetch("/api/projects");
      const data = await res.json();
      setProjects(data.projects || []);
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const toggleMilestone = async (proj: any, mId: string) => {
    const updatedMilestones = (proj.milestones || []).map((m: any) =>
      m.id === mId ? { ...m, done: !m.done } : m
    );
    setProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, milestones: updatedMilestones } : p)));
    await fetch("/api/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: proj.id, milestones: updatedMilestones })
    }).catch(() => {});
  };

  const downloadReport = (proj: any) => {
    const w = window.open("", "_blank", "width=800,height=900");
    if (!w) return;
    const total = Number(proj.totalInr ?? proj.total_inr ?? 0);
    const paid = Number(proj.advancePaidInr ?? proj.advance_paid_inr ?? 0);
    const balance = Math.max(0, total - paid);
    const milestonesHtml = (proj.milestones || [])
      .map((m: any) => `<li>${m.done ? "✅" : "⏳"} ${m.title}</li>`)
      .join("");
    w.document.write(`
      <html><head><title>Project Report - ${proj.clientName || proj.client_name}</title>
      <style>body{font-family:system-ui,sans-serif;padding:40px;color:#18181b;max-width:760px;margin:auto}h1{font-size:20px;border-bottom:2px solid #18181b;padding-bottom:12px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #e4e4e7;padding:10px;font-size:13px;text-align:left}th{background:#f4f4f5}</style>
      </head><body>
      <h1>BrightLoop Technology — Project & Payment Status Report</h1>
      <p><strong>Client:</strong> ${proj.clientName || proj.client_name} &bull; <strong>Service:</strong> ${proj.service}</p>
      <p><strong>Payment Terms:</strong> ${proj.paymentTerms || proj.payment_terms} &bull; <strong>Target Deadline:</strong> ${proj.deadline}</p>
      <table>
        <tr><th>Total Value</th><th>Advance Paid</th><th>Balance Due</th></tr>
        <tr><td>₹${total.toLocaleString("en-IN")}</td><td>₹${paid.toLocaleString("en-IN")}</td><td><strong>₹${balance.toLocaleString("en-IN")}</strong></td></tr>
      </table>
      <h3>Milestones</h3><ul>${milestonesHtml}</ul>
      <script>setTimeout(() => window.print(), 250);</script></body></html>
    `);
    w.document.close();
  };

  const totalValue = projects.reduce((s, p) => s + Number(p.totalInr ?? p.total_inr ?? 0), 0);
  const totalPaid = projects.reduce((s, p) => s + Number(p.advancePaidInr ?? p.advance_paid_inr ?? 0), 0);

  return (
    <div className="min-h-screen flex flex-col">
      <TopHeader title="Client Projects & Delivery" />
      <div className="p-6 max-w-6xl mx-auto w-full space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-white border border-zinc-200 shadow-2xs">
            <div className="text-xs text-zinc-500">Active Projects</div>
            <div className="text-2xl font-bold text-zinc-900 mt-1">{projects.length}</div>
          </div>
          <div className="p-4 rounded-xl bg-white border border-zinc-200 shadow-2xs">
            <div className="text-xs text-zinc-500">Total Contract Value</div>
            <div className="text-2xl font-bold text-zinc-900 mt-1">₹{totalValue.toLocaleString("en-IN")}</div>
          </div>
          <div className="p-4 rounded-xl bg-white border border-zinc-200 shadow-2xs">
            <div className="text-xs text-zinc-500">Advance Collected</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">₹{totalPaid.toLocaleString("en-IN")}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {["All", "Onboarding", "In Progress", "QA & Review", "Completed"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                statusFilter === st
                  ? "bg-zinc-900 text-white border-zinc-900"
                  : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-xs text-zinc-500">Loading projects...</div>
        ) : projects.length === 0 ? (
          <div className="p-12 text-center rounded-xl bg-white border border-zinc-200 text-xs text-zinc-500">
            No active projects yet. Open any deal in <span className="font-semibold text-zinc-900">/crm</span> and click{" "}
            <span className="font-semibold text-zinc-900">Convert to Project</span>.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects
              .filter((p) => statusFilter === "All" || (p.status || "Onboarding") === statusFilter)
              .map((proj) => {
              const ms = proj.milestones || [];
              const doneCount = ms.filter((m: any) => m.done).length;
              const pct = ms.length > 0 ? Math.round((doneCount / ms.length) * 100) : 0;
              const total = Number(proj.totalInr ?? proj.total_inr ?? 0);
              const paid = Number(proj.advancePaidInr ?? proj.advance_paid_inr ?? 0);
              return (
                <div key={proj.id} className="p-5 rounded-xl bg-white border border-zinc-200 shadow-2xs space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                        <Briefcase size={15} /> {proj.clientName || proj.client_name}
                      </h3>
                      <p className="text-xs text-zinc-500 mt-0.5">{proj.service} &bull; Due: {proj.deadline}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-[11px] font-semibold text-zinc-800">
                      {pct}% Done
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs flex flex-wrap justify-between gap-2">
                    <span className="flex items-center gap-1 font-semibold text-zinc-900">
                      <IndianRupee size={13} /> ₹{total.toLocaleString("en-IN")} (Paid: ₹{paid.toLocaleString("en-IN")})
                    </span>
                    <span className="font-bold text-emerald-700">
                      Net Profit: ₹{(total - Number(proj.hostingInr ?? proj.hosting_inr ?? 0) - Number(proj.databaseInr ?? proj.database_inr ?? 0) - Number(proj.otherExpenseInr ?? proj.other_expense_inr ?? 0)).toLocaleString("en-IN")}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <label className="space-y-1">
                      <span className="text-zinc-500">Hosting (₹)</span>
                      <input
                        type="number"
                        defaultValue={proj.hostingInr ?? proj.hosting_inr ?? 0}
                        onBlur={(e) => {
                          const val = Number(e.target.value || 0);
                          setProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, hostingInr: val } : p)));
                          fetch("/api/projects", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ id: proj.id, hostingInr: val })
                          }).catch(() => {});
                        }}
                        className="w-full px-2 py-1 rounded bg-zinc-50 border border-zinc-200 text-zinc-900"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-zinc-500">Database (₹)</span>
                      <input
                        type="number"
                        defaultValue={proj.databaseInr ?? proj.database_inr ?? 0}
                        onBlur={(e) => {
                          const val = Number(e.target.value || 0);
                          setProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, databaseInr: val } : p)));
                          fetch("/api/projects", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ id: proj.id, databaseInr: val })
                          }).catch(() => {});
                        }}
                        className="w-full px-2 py-1 rounded bg-zinc-50 border border-zinc-200 text-zinc-900"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-zinc-500">Other (₹)</span>
                      <input
                        type="number"
                        defaultValue={proj.otherExpenseInr ?? proj.other_expense_inr ?? 0}
                        onBlur={(e) => {
                          const val = Number(e.target.value || 0);
                          setProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, otherExpenseInr: val } : p)));
                          fetch("/api/projects", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ id: proj.id, otherExpenseInr: val })
                          }).catch(() => {});
                        }}
                        className="w-full px-2 py-1 rounded bg-zinc-50 border border-zinc-200 text-zinc-900"
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    {ms.map((m: any) => (
                      <button
                        key={m.id}
                        onClick={() => toggleMilestone(proj, m.id)}
                        className="w-full flex items-center gap-2 text-left text-xs text-zinc-700 hover:text-zinc-900 py-1"
                      >
                        {m.done ? (
                          <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                        ) : (
                          <Circle size={14} className="text-zinc-400 shrink-0" />
                        )}
                        <span className={m.done ? "line-through text-zinc-400" : ""}>{m.title}</span>
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => downloadReport(proj)}
                    className="w-full py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <FileText size={13} /> Download Project Status Report (PDF)
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
