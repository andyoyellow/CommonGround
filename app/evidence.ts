import { dossiers, getDossier, type Dossier, type EvidenceItem } from "./data";

export function evidenceItems(dossier: Dossier) {
  return [
    ...dossier.documented.map(item => ({ item, tier: "Documented" })),
    ...dossier.consensus.map(item => ({ item, tier: "Broadly supported" })),
    ...dossier.uncertainties.map(item => ({ item, tier: "Still unresolved" })),
  ];
}

export function evidenceParams() {
  return dossiers.flatMap(dossier => evidenceItems(dossier).map(({ item }) => ({ slug: dossier.slug, id: item.id })));
}

export function evidencePath(slug: string, id: string) {
  return `/debates/${slug}/evidence/${id}/`;
}

export type CardParams = { params: Promise<{ slug: string; id: string }> };

export function getCard({ slug, id }: { slug: string; id: string }) {
  const dossier = getDossier(slug);
  if (!dossier) return;
  const entry = evidenceItems(dossier).find(({ item }) => item.id === id);
  if (!entry) return;
  const sources = dossier.sources.filter(source => entry.item.sources.includes(source.id));
  const path = evidencePath(slug, id);
  return { ...entry, dossier, sources, path };
}

export function briefingItems(dossier: Dossier) {
  // Never promote a flagged or reclassified statement as a documented finding.
  const facts = dossier.documented.filter(item => !item.flag).slice(0, 3);
  const questions = dossier.uncertainties.filter(item => !item.flag);
  const question: EvidenceItem | undefined = questions.find(item => item.id === dossier.briefing.question) ?? questions[0];
  return { facts, question };
}
