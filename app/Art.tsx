import Image from "next/image";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const covers: Record<string, string> = {
  "immigration-enforcement-due-process": "courthouse",
  "youth-social-media-restrictions": "connection",
  "ai-data-centers-energy-demand": "power",
};

export function Cover({ slug }: { slug: string }) {
  const name = covers[slug] ?? "meeting";
  return (
    <div className={`cover ${name}`}>
      <Image alt="" src={`${base}/art/${name}.webp`} width={1120} height={560} />
    </div>
  );
}

export function Light() {
  return <Image className="hero-light" alt="" src={`${base}/art/meeting.webp`} width={1848} height={1142} priority />;
}

export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 52 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="15" stroke="#ffadcf" strokeWidth="1.8" />
      <circle cx="36" cy="16" r="15" stroke="#92e8de" strokeWidth="1.8" />
      <path d="M26 4.82a15 15 0 0 1 0 22.36 15 15 0 0 1 0-22.36Z" fill="#ffebce" stroke="#ffebce" strokeWidth="1.7" />
    </svg>
  );
}

export function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path transform={down ? "rotate(90 12 12)" : undefined} d="M3 12h18m-7-7 7 7-7 7" />
    </svg>
  );
}
