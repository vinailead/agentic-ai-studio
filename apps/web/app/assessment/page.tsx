import type { Metadata } from "next";
import Link from "next/link";
import { MasterConsultantWorkbench } from "@/components/MasterConsultantWorkbench";

export const metadata: Metadata = {
  title: "Enterprise AI Readiness & Spec Discovery Workbench — Agentic Studio",
  description:
    "Two-pass LangGraph spec-driven discovery workbench with deterministic-first triage, FMEA failure register, 3-option trade-off matrix, and exportable spec.md + eval_set.json.",
};

const ADVANTAGES = [
  {
    label: "01 · Honest Pushback",
    title: "Tells you when not to use an agent",
    detail:
      "General chat models tend to agree with your prompt. This assessment checks whether regular software, rules, or existing tools solve the problem better.",
  },
  {
    label: "02 · Two-Pass Discovery",
    title: "Asks missing questions before recommending",
    detail:
      "Instead of guessing in one pass, it pauses to confirm volume, data sensitivity, error tolerance, and connected systems before proposing an approach.",
  },
  {
    label: "03 · Concrete Outputs",
    title: "Exports specs, risks, and test sets",
    detail:
      "Produces a repeatable step-by-step plan, 3 architecture options, failure risks, and a starter evaluation set—not disposable chat text.",
  },
] as const;

export default function AssessmentPage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0C0C0C]">
      {/* Sharp Architectural Header */}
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
            <span className="hidden font-mono text-xs text-[#6B6B6B] sm:inline">
              / Readiness Assessment &amp; Spec Discovery
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/#evidence-pledge"
              className="hidden font-mono text-xs text-[#581CCB] hover:underline md:inline"
            >
              Evidence-Only Pledge
            </Link>
            <Link
              href="/"
              className="border border-[#0C0C0C] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-medium text-[#0C0C0C] transition-colors hover:bg-[#0C0C0C] hover:text-white"
            >
              ← Back to Hub
            </Link>
          </div>
        </div>
      </header>

      {/* Why This Bench vs. Direct Frontier LLM Strip */}
      <section className="border-b border-[#E3E3E3] bg-[#F5F5F5]">
        <div className="mx-auto max-w-[1280px] px-6 py-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-wider text-[#581CCB] uppercase">
                Why Use This Instead of a General Chat Model?
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#0C0C0C] sm:text-3xl">
                Structured workflow assessment—not one-shot chat advice.
              </h1>
            </div>
            <span className="font-mono text-[11px] text-[#6B6B6B]">
              NIST AI RMF · ISO/IEC 42001 · OWASP Agentic aligned
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 divide-y divide-[#E3E3E3] border border-[#E3E3E3] bg-[#FFFFFF] md:grid-cols-3 md:divide-x md:divide-y-0">
            {ADVANTAGES.map((item) => (
              <div key={item.label} className="p-4">
                <p className="font-mono text-[10px] font-semibold tracking-wider text-[#8A05FF] uppercase">
                  {item.label}
                </p>
                <p className="mt-1.5 text-sm font-semibold text-[#0C0C0C]">{item.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#4D4D4D]">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Full Two-Pass Discovery & Assessment Workbench */}
      <main className="mx-auto max-w-[1280px] px-6 py-10">
        <MasterConsultantWorkbench />
      </main>
    </div>
  );
}
