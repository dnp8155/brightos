"use client";

import React, { useEffect, useState } from "react";
import { TopHeader } from "@/components/top-header";
import { ArrowLeft, Briefcase, CheckCircle2, Circle, FileText, Search } from "lucide-react";

type DetailTab = "overview" | "financial" | "milestones" | "hosting";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProject, setSelectedProject] = useState<any | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("overview");

  useEffect(() => {
    fetch("/api/projects")
      .then((r) => r.json())
      .then((d) => setProjects(d.projects || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const updateProjectField = async (proj: any, patch: Record<string, any>) => {
    const updated = { ...proj, ...patch };
    setProjects((prev) => prev.map((p) => (p.id === proj.id ? updated : p)));
    if (selectedProject?.id === proj.id) setSelectedProject(updated);
    await fetch("/api/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: proj.id, ...patch })
    }).catch(() => {});
  };

  const downloadReport = (proj: any) => {
    const w = window.open("", "_blank", "width=800,height=900");
    if (!w) return;
    const total = Number(proj.totalInr ?? proj.total_inr ?? 0);
    const paid = Number(proj.advancePaidInr ?? proj.advance_paid_inr ?? 0);
    const exp =
      Number(proj.hostingInr ?? proj.hosting_inr ?? 0) +
      Number(proj.databaseInr ?? proj.database_inr ?? 0) +
      Number(proj.otherExpenseInr ?? proj.other_expense_inr ?? 0);
    const profit = total - exp;
    const milestonesHtml = (proj.milestones || [])
      .map((m: any) => `<li>${m.done ? "✅" : "⏳"} ${m.title}</li>`)
      .join("");
    w.document.write(`
      <html><head><title>Project Report - ${proj.clientName || proj.client_name}</title>
      <style>body{font-family:system-ui,sans-serif;padding:40px;color:#18181b;max-width:760px;margin:auto}h1{font-size:20px;border-bottom:2px solid #18181b;padding-bottom:12px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #e4e4e7;padding:10px;font-size:13px;text-align:left}th{background:#f4f4f5}</style>
      </head><body>
      <h1>BrightLoop Technology — Project & Financial Status Report</h1>
      <p><strong>Client:</strong> ${proj.clientName || proj.client_name} &bull; <strong>Service:</strong> ${proj.service}</p>
      <p><strong>Payment Terms:</strong> ${proj.paymentTerms || proj.payment_terms} &bull; <strong>Deadline:</strong> ${proj.deadline}</p>
      <table>
        <tr><th>Contract Value</th><th>Received</th><th>Expenses</th><th>Net Profit</th></tr>
        <tr><td>₹${total.toLocaleString("en-IN")}</td><td>₹${paid.toLocaleString("en-IN")}</td><td>₹${exp.toLocaleString("en-IN")}</td><td><strong>₹${profit.toLocaleString("en-IN")}</strong></td></tr>
      </table>
      <h3>Milestones</h3><ul>${milestonesHtml}</ul>
      <script>setTimeout(() => window.print(), 250);</script></body></html>
    `);
    w.document.close();
  };

  const filtered = projects.filter((p) => {
    const matchStatus = statusFilter === "All" || (p.status || "Onboarding") === statusFilter;
    const name = String(p.clientName || p.client_name || "").toLowerCase();
    return matchStatus && (!searchQuery.trim() || name.includes(searchQuery.toLowerCase()));
  });

  if (selectedProject) {
    const total = Number(selectedProject.totalInr ?? selectedProject.total_inr ?? 0);
    const paid = Number(selectedProject.advancePaidInr ?? selectedProject.advance_paid_inr ?? 0);
    const pending = Math.max(0, total - paid);
    const hosting = Number(selectedProject.hostingInr ?? selectedProject.hosting_inr ?? 0);
    const db = Number(selectedProject.databaseInr ?? selectedProject.database_inr ?? 0);
    const other = Number(selectedProject.otherExpenseInr ?? selectedProject.other_expense_inr ?? 0);
    const expenses = hosting + db + other;
    const profit = total - expenses;
    const margin = total > 0 ? ((profit / total) * 100).toFixed(1) : "0.0";
    const ms = selectedProject.milestones || [];

    return (
      <div className="min-h-screen flex flex-col">
        <TopHeader title="Client Projects" />
        <div className="p-6 max-w-6xl mx-auto w-full space-y-5">
          <button
            onClick={() => setSelectedProject(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
          >
            <ArrowLeft size={14} /> Back to Projects
          </button>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-zinc-900">{selectedProject.clientName || selectedProject.client_name}</h2>
              <p className="text-xs text-zinc-500 mt-0.5">{selectedProject.id} &bull; {selectedProject.service}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-md bg-zinc-100 border border-zinc-200 text-xs font-semibold text-zinc-800">
                {selectedProject.status || "Onboarding"}
              </span>
              <button
                onClick={() => downloadReport(selectedProject)}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <FileText size={13} /> Download Report (PDF)
              </button>
            </div>
          </div>

          {/* Detail Sub-tabs */}
          <div className="flex items-center gap-4 border-b border-zinc-200 text-xs font-semibold">
            {(["overview", "financial", "milestones", "hosting"] as DetailTab[]).map((t) => (
              <button
                key={t}
                onClick={() => setDetailTab(t)}
                className={`pb-2.5 capitalize border-b-2 transition-colors ${
                  detailTab === t ? "border-zinc-900 text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800"
                }`}
              >
                {t === "hosting" ? "Hosting & Expenses" : t}
              </button>
            ))}
          </div>

          {detailTab === "overview" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 p-5 rounded-xl bg-white border border-zinc-200 shadow-2xs space-y-4">
                <h3 className="text-sm font-bold text-zinc-900">Project Information</h3>
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div><div className="text-zinc-400">Client Name</div><div className="font-semibold text-zinc-900 mt-0.5">{selectedProject.clientName || selectedProject.client_name}</div></div>
                  <div><div className="text-zinc-400">Contact</div><div className="font-semibold text-zinc-900 mt-0.5">{selectedProject.contactName || selectedProject.contact_name || "—"}</div></div>
                  <div><div className="text-zinc-400">Client Email</div><div className="font-semibold text-zinc-900 mt-0.5">{selectedProject.contactEmail || selectedProject.contact_email || "—"}</div></div>
                  <div><div className="text-zinc-400">Target Deadline</div><div className="font-semibold text-zinc-900 mt-0.5">{selectedProject.deadline || "—"}</div></div>
                  <div className="col-span-2"><div className="text-zinc-400">Payment Terms</div><div className="font-semibold text-zinc-900 mt-0.5">{selectedProject.paymentTerms || selectedProject.payment_terms}</div></div>
                </div>
              </div>
              <div className="p-5 rounded-xl bg-white border border-zinc-200 shadow-2xs space-y-3">
                <h3 className="text-sm font-bold text-zinc-900">Quick Financials</h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between"><span className="text-zinc-500">Project Value</span><span className="font-semibold">₹{total.toLocaleString("en-IN")}</span></div>
                  <div className="flex justify-between"><span className="text-zinc-500">Received</span><span className="font-semibold text-emerald-600">₹{paid.toLocaleString("en-IN")}</span></div>
                  <div className="flex justify-between"><span className="text-zinc-500">Pending</span><span className="font-semibold text-amber-600">₹{pending.toLocaleString("en-IN")}</span></div>
                  <div className="flex justify-between"><span className="text-zinc-500">Expenses</span><span className="font-semibold text-rose-600">₹{expenses.toLocaleString("en-IN")}</span></div>
                  <div className="flex justify-between pt-2 border-t border-zinc-100"><span className="font-semibold text-zinc-900">Net Profit</span><span className="font-bold text-emerald-600">₹{profit.toLocaleString("en-IN")}</span></div>
                  <div className="flex justify-between"><span className="text-zinc-500">Margin</span><span className="font-semibold">{margin}%</span></div>
                </div>
              </div>
            </div>
          )}

          {detailTab === "financial" && (
            <div className="p-5 rounded-xl bg-white border border-zinc-200 shadow-2xs space-y-4 max-w-xl">
              <h3 className="text-sm font-bold text-zinc-900">Payment Received & Terms</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-zinc-500">Advance / Paid (₹)</span>
                  <input
                    type="number"
                    defaultValue={paid}
                    onBlur={(e) => updateProjectField(selectedProject, { advancePaidInr: Number(e.target.value || 0) })}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-zinc-500">Payment Terms</span>
                  <input
                    type="text"
                    defaultValue={selectedProject.paymentTerms || selectedProject.payment_terms}
                    onBlur={(e) => updateProjectField(selectedProject, { paymentTerms: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200"
                  />
                </label>
              </div>
            </div>
          )}

          {detailTab === "milestones" && (
            <div className="p-5 rounded-xl bg-white border border-zinc-200 shadow-2xs space-y-3 max-w-xl">
              <h3 className="text-sm font-bold text-zinc-900">Delivery Milestones</h3>
              {ms.map((m: any) => (
                <button
                  key={m.id}
                  onClick={() =>
                    updateProjectField(selectedProject, {
                      milestones: ms.map((x: any) => (x.id === m.id ? { ...x, done: !x.done } : x))
                    })
                  }
                  className="w-full flex items-center gap-2.5 text-left text-xs text-zinc-800 py-1.5"
                >
                  {m.done ? <CheckCircle2 size={15} className="text-emerald-600" /> : <Circle size={15} className="text-zinc-400" />}
                  <span className={m.done ? "line-through text-zinc-400" : "font-medium"}>{m.title}</span>
                </button>
              ))}
            </div>
          )}

          {detailTab === "hosting" && (
            <div className="p-5 rounded-xl bg-white border border-zinc-200 shadow-2xs space-y-4 max-w-xl">
              <h3 className="text-sm font-bold text-zinc-900">Platform & Infrastructure Expenses (₹)</h3>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-zinc-500">Hosting (₹)</span>
                  <input type="number" defaultValue={hosting} onBlur={(e) => updateProjectField(selectedProject, { hostingInr: Number(e.target.value || 0) })} className="w-full px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200" />
                </label>
                <label className="space-y-1">
                  <span className="text-zinc-500">Database (₹)</span>
                  <input type="number" defaultValue={db} onBlur={(e) => updateProjectField(selectedProject, { databaseInr: Number(e.target.value || 0) })} className="w-full px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200" />
                </label>
                <label className="space-y-1">
                  <span className="text-zinc-500">Other (₹)</span>
                  <input type="number" defaultValue={other} onBlur={(e) => updateProjectField(selectedProject, { otherExpenseInr: Number(e.target.value || 0) })} className="w-full px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200" />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <TopHeader title="Projects" />
      <div className="p-6 max-w-7xl mx-auto w-full space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 bg-zinc-100 p-1 rounded-lg border border-zinc-200">
            {["All", "Onboarding", "In Progress", "QA & Review", "Completed"].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  statusFilter === st ? "bg-white text-zinc-900 shadow-2xs" : "text-zinc-500 hover:text-zinc-900"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-2.5 text-zinc-400" />
            <input
              type="text"
              placeholder="Search projects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-900"
            />
          </div>
        </div>

        {loading ? (
          <div className="text-xs text-zinc-500">Loading projects...</div>
        ) : filtered.length === 0 ? (
          <div className="p-14 text-center rounded-xl bg-white border border-zinc-200 text-xs text-zinc-500">
            No client projects yet. Convert any discovered lead from <span className="font-semibold text-zinc-900">/crm</span> using{" "}
            <span className="font-semibold text-zinc-900">Convert to Project</span>.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filtered.map((proj) => {
              const ms = proj.milestones || [];
              const pct = ms.length > 0 ? Math.round((ms.filter((m: any) => m.done).length / ms.length) * 100) : 0;
              const total = Number(proj.totalInr ?? proj.total_inr ?? 0);
              const paid = Number(proj.advancePaidInr ?? proj.advance_paid_inr ?? 0);
              return (
                <div
                  key={proj.id}
                  onClick={() => { setSelectedProject(proj); setDetailTab("overview"); }}
                  className="p-4 rounded-xl bg-white border border-zinc-200 hover:border-zinc-400 cursor-pointer space-y-3 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-700">
                      <Briefcase size={15} />
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-[10px] font-semibold">
                      {proj.status || "Onboarding"}
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-zinc-900 truncate">{proj.clientName || proj.client_name}</div>
                    <div className="text-[11px] text-zinc-400 truncate">{proj.service}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-zinc-700">{pct}%</span>
                      <span className="text-zinc-500">₹{paid.toLocaleString("en-IN")} / ₹{total.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                      <div className="h-full bg-zinc-900 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
