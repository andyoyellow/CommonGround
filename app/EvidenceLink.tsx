import Link from "next/link";
import { ShareIcon } from "./Art";
import type { EvidenceItem } from "./data";
import { evidencePath } from "./evidence";

export function EvidenceLink({ slug, item }: { slug: string; item: EvidenceItem }) {
  return (
    <Link className="evidence-link" prefetch={false} href={evidencePath(slug, item.id)}>
      <ShareIcon />{item.flag ? "View caution" : "Share evidence card"}
      <span className="sr-only">: {item.title}</span>
    </Link>
  );
}
