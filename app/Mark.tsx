// The same open book and sun appear in the masthead, the record and shared images.
export default function Mark({ light = false }: { light?: boolean }) {
  return (
    <svg className="mark" width="50" height="40" viewBox="0 0 50 40" fill="none" aria-hidden="true">
      <circle cx="25" cy="10" r="9" fill="#ffac16" />
      <path d="M4 9Q15 9 23.5 20V33Q15 25 4 25Z" fill={light ? "#73d8ca" : "#00776f"} />
      <path d="M46 9Q35 9 26.5 20V33Q35 25 46 25Z" fill={light ? "#ff8262" : "#d94828"} />
      <path d="M1 28Q15 28 25 37Q35 28 49 28V32Q35 32 27 40H23Q15 32 1 32Z" fill={light ? "#fff4dc" : "#271931"} />
    </svg>
  );
}
