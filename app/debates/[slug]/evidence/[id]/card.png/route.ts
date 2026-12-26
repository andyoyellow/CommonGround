import { evidenceParams, getCard, type CardParams } from "../../../../../evidence";
import { renderCard } from "../../../../../og/renderCard";

export const dynamic = "force-static";

export function generateStaticParams() {
  return evidenceParams();
}

export async function GET(_request: Request, { params }: CardParams) {
  const card = getCard(await params);
  return card ? renderCard(card) : new Response(null, { status: 404 });
}
