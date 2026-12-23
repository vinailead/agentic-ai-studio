import { notFound } from "next/navigation";
import { StudioWorkbench } from "@/components/StudioWorkbench";
import { USE_CASES } from "@/lib/studio-types";

export function generateStaticParams() {
  return USE_CASES.map((uc) => ({ slug: uc.slug }));
}

export default async function StudioUseCasePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const useCase = USE_CASES.find((uc) => uc.slug === slug);
  if (!useCase) {
    notFound();
  }
  return <StudioWorkbench key={useCase.slug} useCase={useCase} />;
}
