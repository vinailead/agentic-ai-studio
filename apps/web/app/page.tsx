import Link from "next/link";
import { ArchitectureBlueprintGallery } from "@/components/ArchitectureDiagrams";
import { MasterConsultantWorkbench } from "@/components/MasterConsultantWorkbench";
import { USE_CASES } from "@/lib/studio-types";

const RECENTLY_SHIPPED = [
  {
    slug: "zendesk-ces",
    number: "00",
    title: "Zendesk Customer Effort Scoring & Slack Escalation",
    shortTitle: "Zendesk CES",
    riskBadge: "TIER_2_WRITE_HITL",
    industries: "POS · Retail · Hospitality · SaaS Support",
    pattern:
      "Catch high-effort escalations before churn happens. Reads full ticket history, scores Customer Effort consistently, and routes urgent cases to Slack—calibrated in shadow mode first.",
  },
  ...USE_CASES,
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0C0C0C]">
      {/* Render.com Sharp Architectural Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#E3E3E3] bg-[#FFFFFF]">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-base font-bold tracking-tight text-[#0C0C0C]"
            >
              <span className="inline-block h-4 w-4 bg-[#8A05FF]" />
              <span>Agentic Studio</span>
            </Link>
            <nav className="hidden items-center gap-6 text-sm text-[#4D4D4D] md:flex">
              <a href="#readiness-assessment" className="transition-colors hover:text-[#8A05FF]">
                Readiness Assessment
              </a>
              <a href="#architecture-blueprints" className="transition-colors hover:text-[#8A05FF]">
                Blueprints
              </a>
              <a href="#recently-shipped" className="transition-colors hover:text-[#8A05FF]">
                Recently Shipped
              </a>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-xs text-[#6B6B6B] sm:inline">
              Vinoth Nataraj · AI Solutions Architecture
            </span>
            <a
              href="#readiness-assessment"
              className="bg-[#0C0C0C] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#8A05FF]"
            >
              Run Assessment →
            </a>
          </div>
        </div>
      </header>

      {/* Enterprise Render.com Hero Band */}
      <section className="border-b border-[#E3E3E3] bg-[#FFFFFF]">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 divide-y divide-[#E3E3E3] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          <div className="px-6 py-14 lg:col-span-7 lg:py-20">
            <h1 className="text-4xl leading-[1.06] font-semibold tracking-tight text-[#0C0C0C] sm:text-5xl lg:text-[3.5rem]">
              Build production agents for{" "}
              <span className="text-[#8A05FF]">complex business workflows.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#4D4D4D] sm:text-lg">
              Move from isolated AI pilots to measurable operating impact. Scope where agentic AI
              outperforms deterministic software, engineer the harness for planning, context
              management, and human oversight, and prove accuracy in shadow mode before rollout.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#readiness-assessment"
                className="bg-[#0C0C0C] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#8A05FF]"
              >
                Scope Your Workflow →
              </a>
              <a
                href="#recently-shipped"
                className="border border-[#0C0C0C] bg-[#FFFFFF] px-5 py-3 text-sm font-medium text-[#0C0C0C] transition-colors hover:bg-[#F5F5F5]"
              >
                Explore Recently Shipped
              </a>
            </div>
          </div>

          <div className="flex flex-col justify-between bg-[#F5F5F5] p-6 lg:col-span-5 lg:p-8">
            <div>
              <p className="font-mono text-xs font-medium text-[#581CCB] uppercase">
                Studio Capabilities &amp; Delivery Model
              </p>
              <dl className="mt-4 divide-y divide-[#E3E3E3] border-y border-[#E3E3E3] font-mono text-xs">
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-[#6B6B6B]">Workflow &amp; Value Triage</dt>
                  <dd className="text-right font-medium text-[#0C0C0C]">
                    Agentic AI vs. Deterministic Software
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-[#6B6B6B]">Agent Harness Design</dt>
                  <dd className="text-right font-medium text-[#0C0C0C]">
                    Planning, Context Management &amp; Orchestration
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-[#6B6B6B]">Enterprise Context Layer</dt>
                  <dd className="text-right font-medium text-[#581CCB]">
                    Governed Data, Lineage &amp; Role-Scoped MCP
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-[#6B6B6B]">Human Oversight &amp; Risk</dt>
                  <dd className="text-right font-medium text-[#0C0C0C]">
                    Read-Only Defaults, Approval Pauses &amp; Audits
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-[#6B6B6B]">Evals &amp; Shadow Trials</dt>
                  <dd className="text-right font-medium text-[#0C0C0C]">
                    SME-Calibrated Rubrics Before Live Rollout
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-[#6B6B6B]">Unit Economics</dt>
                  <dd className="text-right font-medium text-[#0C0C0C]">
                    Frontier vs. Open-Weight Routing &amp; Budgets
                  </dd>
                </div>
              </dl>
            </div>
            <p className="mt-5 font-mono text-[11px] text-[#6B6B6B]">
              Outcome-first architecture · Shadow-mode verified · Zero unapproved autonomous writes
            </p>
          </div>
        </div>
      </section>

      <main className="mx-auto flex max-w-[1280px] flex-col gap-14 px-6 py-12">
        {/* Enterprise AI Readiness & Feasibility Assessment */}
        <div id="readiness-assessment">
          <MasterConsultantWorkbench />
        </div>

        {/* Visual Architecture Infographic Blueprints */}
        <ArchitectureBlueprintGallery />

        {/* Recently Shipped Table */}
        <section id="recently-shipped">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl font-semibold tracking-tight text-[#0C0C0C]">
              Recently Shipped
            </h2>
            <span className="font-mono text-xs text-[#6B6B6B]">
              Runnable agent harnesses scoped to real business problems—with planning, context
              management, governance, and live evals
            </span>
          </div>

          <div className="overflow-x-auto border border-[#E3E3E3] bg-[#FFFFFF]">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E3E3E3] bg-[#F5F5F5] font-mono text-[11px] text-[#6B6B6B] uppercase">
                  <th className="px-5 py-3 font-medium">System</th>
                  <th className="px-4 py-3 font-medium">Risk Tier</th>
                  <th className="px-4 py-3 font-medium">Industries</th>
                  <th className="px-4 py-3 text-right font-medium">Workbench</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E3E3]">
                {RECENTLY_SHIPPED.map((uc) => (
                  <tr key={uc.slug} className="transition-colors hover:bg-[#F5F5F5]">
                    <td className="px-5 py-4">
                      <Link
                        href={`/studio/${uc.slug}`}
                        className="font-semibold text-[#0C0C0C] hover:text-[#8A05FF]"
                      >
                        <span className="mr-2 font-mono text-xs text-[#8A05FF]">{uc.number}</span>
                        {uc.title}
                      </Link>
                      <p className="mt-1 font-mono text-[11px] text-[#6B6B6B]">{uc.pattern}</p>
                    </td>
                    <td className="px-4 py-4">
                      <span className="inline-block bg-[#E7DBFF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#332D5D]">
                        {uc.riskBadge}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-xs text-[#4D4D4D]">{uc.industries}</td>
                    <td className="px-4 py-4 text-right">
                      <Link
                        href={`/studio/${uc.slug}`}
                        className="inline-block border border-[#0C0C0C] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#0C0C0C] transition-colors hover:bg-[#0C0C0C] hover:text-white"
                      >
                        Open →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
