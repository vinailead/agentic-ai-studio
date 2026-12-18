import Link from "next/link";
import { ArchitectureBlueprintGallery } from "@/components/ArchitectureDiagrams";
import { EvidencePledgeSection, EvidencePledgeStamp } from "@/components/EvidencePledge";
import { USE_CASES } from "@/lib/studio-types";

const CONTROL_LABEL: Record<string, string> = {
  TIER_0_READ: "Read-Only · Role-Scoped",
  TIER_1_DRAFT: "Draft Only · Human Review",
  TIER_2_WRITE_HITL: "Human Approval Required",
};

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
      {/* Sharp Architectural Top Navigation */}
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
              <a href="#recently-shipped" className="transition-colors hover:text-[#8A05FF]">
                Live Systems
              </a>
              <a href="#architecture-blueprints" className="transition-colors hover:text-[#8A05FF]">
                Methodology
              </a>
              <Link href="/assessment" className="transition-colors hover:text-[#8A05FF]">
                Assessment
              </Link>
              <a href="#evidence-pledge" className="transition-colors hover:text-[#8A05FF]">
                Standards
              </a>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-xs text-[#6B6B6B] sm:inline">
              Vinoth Nataraj · AI Solutions Architecture
            </span>
            <Link
              href="/assessment"
              className="bg-[#0C0C0C] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#8A05FF]"
            >
              Run Assessment →
            </Link>
          </div>
        </div>
      </header>

      {/* 1. Hero Band — Clear Offer + Two Engagement Tracks */}
      <section className="border-b border-[#E3E3E3] bg-[#FFFFFF]">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 divide-y divide-[#E3E3E3] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          <div className="px-6 py-14 lg:col-span-7 lg:py-20">
            <div className="mb-6">
              <EvidencePledgeStamp />
            </div>
            <h1 className="text-4xl leading-[1.06] font-semibold tracking-tight text-[#0C0C0C] sm:text-5xl lg:text-[3.5rem]">
              Reliable AI for <span className="text-[#8A05FF]">real business work.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#4D4D4D] sm:text-lg">
              Assess what to automate, test it safely on real data, and put it into production with
              human oversight.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/assessment"
                className="bg-[#0C0C0C] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#8A05FF]"
              >
                Start Free Assessment →
              </Link>
              <a
                href="#recently-shipped"
                className="border border-[#0C0C0C] bg-[#FFFFFF] px-5 py-3 text-sm font-medium text-[#0C0C0C] transition-colors hover:bg-[#F5F5F5]"
              >
                Explore Live Systems
              </a>
            </div>
          </div>

          {/* Two Concrete Engagement Tracks (Replaces Duplicate 6-Row Table) */}
          <div className="flex flex-col justify-between bg-[#F5F5F5] p-6 lg:col-span-5 lg:p-8">
            <div>
              <p className="font-mono text-xs font-medium text-[#581CCB] uppercase">
                Two Ways We Work With Teams
              </p>

              <div className="mt-4 divide-y divide-[#E3E3E3] border-y border-[#E3E3E3]">
                <div className="py-4">
                  <div className="flex items-center justify-between font-mono text-[11px] uppercase">
                    <span className="font-semibold text-[#8A05FF]">01 · Assessment</span>
                    <span className="text-[#6B6B6B]">Before You Build</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-[#0C0C0C]">
                    AI Readiness &amp; Workflow Scoping
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#4D4D4D]">
                    Decide whether to build, buy, or skip AI. Leave with a clear workflow plan,
                    risk list, cost model, and starter test set.
                  </p>
                  <Link
                    href="/assessment"
                    className="mt-2.5 inline-block font-mono text-xs font-medium text-[#0C0C0C] underline-offset-4 hover:text-[#8A05FF] hover:underline"
                  >
                    Run Self-Serve Assessment →
                  </Link>
                </div>

                <div className="py-4">
                  <div className="flex items-center justify-between font-mono text-[11px] uppercase">
                    <span className="font-semibold text-[#8A05FF]">02 · Solutions</span>
                    <span className="text-[#6B6B6B]">Shadow to Production</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-[#0C0C0C]">
                    Applied AI Systems &amp; Governance
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#4D4D4D]">
                    Connect AI safely to live company tools, verify accuracy in shadow mode, and
                    ship with role-based access and human approvals.
                  </p>
                  <a
                    href="#recently-shipped"
                    className="mt-2.5 inline-block font-mono text-xs font-medium text-[#0C0C0C] underline-offset-4 hover:text-[#8A05FF] hover:underline"
                  >
                    Inspect Live Systems ↓
                  </a>
                </div>
              </div>
            </div>

            <p className="mt-5 font-mono text-[11px] text-[#6B6B6B]">
              Shadow-tested before launch · Human approval on writes · Vendor-independent
            </p>
          </div>
        </div>
      </section>

      <main className="mx-auto flex max-w-[1280px] flex-col gap-14 px-6 py-12">
        {/* 2. Proof First — Live Working Systems */}
        <section id="recently-shipped">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-wider text-[#581CCB] uppercase">
                Live Proof · Working Systems
              </p>
              <h2 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#0C0C0C]">
                Systems You Can Test Right Now
              </h2>
            </div>
            <span className="font-mono text-xs text-[#6B6B6B]">
              Open any system to test role-based access, approval pauses, and live evaluations
            </span>
          </div>

          <div className="overflow-x-auto border border-[#E3E3E3] bg-[#FFFFFF]">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E3E3E3] bg-[#F5F5F5] font-mono text-[11px] text-[#6B6B6B] uppercase">
                  <th className="px-5 py-3 font-medium">System</th>
                  <th className="px-4 py-3 font-medium">Safety Control</th>
                  <th className="px-4 py-3 font-medium">Industries</th>
                  <th className="px-4 py-3 text-right font-medium">Live App</th>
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
                        {CONTROL_LABEL[uc.riskBadge] ?? uc.riskBadge}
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
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E3E3] bg-[#F5F5F5] px-5 py-3 font-mono text-xs">
              <span className="text-[#4D4D4D]">
                Every system above was delivered using the same 6-step enterprise standard below.
              </span>
              <a
                href="#architecture-blueprints"
                className="font-semibold text-[#581CCB] hover:text-[#8A05FF]"
              >
                See the 6-Step Delivery Standard ↓
              </a>
            </div>
          </div>
        </section>

        {/* 3. How Every Engagement Runs — Connected to Live Systems & Assessment */}
        <ArchitectureBlueprintGallery />

        {/* 4. Action — Apply Step 01 to Your Own Workflow */}
        <section
          id="readiness-assessment"
          aria-labelledby="scoping-cta-heading"
          className="border border-[#0C0C0C] bg-[#FFFFFF]"
        >
          <div className="grid grid-cols-1 divide-y divide-[#E3E3E3] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="flex flex-col justify-between p-6 lg:col-span-5 lg:p-8">
              <div>
                <p className="font-mono text-[11px] font-semibold tracking-wider text-[#581CCB] uppercase">
                  Ready to Scope Your Own Workflow?
                </p>
                <h2
                  id="scoping-cta-heading"
                  className="mt-2 text-2xl font-semibold tracking-tight text-[#0C0C0C]"
                >
                  Run the Enterprise Readiness Assessment.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#4D4D4D]">
                  Pasting a business problem into a general chat model gives quick advice, but it
                  rarely pushes back, guesses missing details, and leaves you with plain text. This
                  assessment asks the hard operational questions first and outputs a concrete plan.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/assessment"
                  className="bg-[#0C0C0C] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#8A05FF]"
                >
                  Start Free Assessment →
                </Link>
                <span className="font-mono text-[11px] text-[#6B6B6B]">
                  No API key required · Optional BYOK
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 divide-y divide-[#E3E3E3] bg-[#F5F5F5] sm:grid-cols-2 sm:divide-x lg:col-span-7">
              <div className="p-5">
                <p className="font-mono text-[10px] font-semibold tracking-wider text-[#8A05FF] uppercase">
                  01 · Honest Pushback
                </p>
                <p className="mt-1.5 text-sm font-semibold text-[#0C0C0C]">
                  Tells you when to skip AI
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#4D4D4D]">
                  Flags when regular software, SQL, or simple rules work better than an AI agent—so
                  you avoid unnecessary model spend.
                </p>
              </div>
              <div className="p-5">
                <p className="font-mono text-[10px] font-semibold tracking-wider text-[#8A05FF] uppercase">
                  02 · Two-Pass Discovery
                </p>
                <p className="mt-1.5 text-sm font-semibold text-[#0C0C0C]">
                  Asks missing questions first
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#4D4D4D]">
                  Pauses to confirm volume, data sensitivity, and risk tolerance before
                  recommending an approach.
                </p>
              </div>
              <div className="p-5">
                <p className="font-mono text-[10px] font-semibold tracking-wider text-[#8A05FF] uppercase">
                  03 · Concrete Outputs
                </p>
                <p className="mt-1.5 text-sm font-semibold text-[#0C0C0C]">
                  Exports specs, risks &amp; test sets
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#4D4D4D]">
                  Produces a step-by-step workflow breakdown, 3 architecture options, failure risks,
                  and a downloadable evaluation set.
                </p>
              </div>
              <div className="p-5">
                <p className="font-mono text-[10px] font-semibold tracking-wider text-[#8A05FF] uppercase">
                  04 · Working Proof
                </p>
                <p className="mt-1.5 text-sm font-semibold text-[#0C0C0C]">
                  Linked to live systems
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#4D4D4D]">
                  Every recommended approach connects to working applications with real approvals,
                  access controls, and live evaluations.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 5. Trust & Standards — Evidence-Only Pledge */}
      <EvidencePledgeSection />
    </div>
  );
}
