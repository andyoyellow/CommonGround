import { covers } from "./covers";
import Image from "next/image";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export function Cover({ slug }: { slug: string }) {
  const name = covers[slug] ?? "meeting";
  return (
    <div className={`cover ${name}`}>
      <picture>
        {covers[slug] && <source media="(max-width: 480px)" srcSet={`${base}/art/${name}-small.webp`} />}
        <Image alt="" src={`${base}/art/${name}.webp`} width={1024} height={512} />
      </picture>
    </div>
  );
}

export function BookArt() {
  return (
    <picture className="hero-art">
      <source media="(max-width: 720px)" srcSet={`${base}/art/common-ground-small.webp`} />
      <Image src={`${base}/art/common-ground.webp`} width={1392} height={928} alt="" loading="eager" fetchPriority="high" />
    </picture>
  );
}

export { default as Mark } from "./Mark";

export function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path transform={down ? "rotate(90 12 12)" : undefined} d="M3 12h18m-7-7 7 7-7 7" />
    </svg>
  );
}

export function ClockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" /><path d="M12 6.5V12l3.5 2" />
    </svg>
  );
}

export function ShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 15V2m-4.5 4.5L12 2l4.5 4.5M5 10H3.5v11h17V10H19" />
    </svg>
  );
}
