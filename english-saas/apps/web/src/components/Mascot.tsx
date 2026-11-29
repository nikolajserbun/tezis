export function Mascot({ mood = "happy", className = "" }: { mood?: "happy" | "cheer" | "oops"; className?: string }) {
  const eye = mood === "oops" ? 6 : 10;
  const mouth =
    mood === "cheer"
      ? "M78 132 Q100 154 122 132"
      : mood === "oops"
        ? "M82 140 Q100 128 118 140"
        : "M82 134 Q100 148 118 134";

  return (
    <svg className={`mascot mascot--${mood} ${className}`} viewBox="0 0 200 200" role="img" aria-label="Маскот Реплики">
      <ellipse cx="100" cy="184" rx="58" ry="8" fill="#0b3d34" opacity="0.12" />
      <path d="M55 78 Q42 42 70 50 Q84 55 82 78" fill="#21b98f" />
      <path d="M145 78 Q158 42 130 50 Q116 55 118 78" fill="#21b98f" />
      <path d="M62 68 Q56 54 70 58" fill="#8ce9c8" />
      <path d="M138 68 Q144 54 130 58" fill="#8ce9c8" />
      <circle cx="100" cy="112" r="64" fill="#2ac99c" />
      <ellipse cx="100" cy="134" rx="42" ry="32" fill="#5cdbb5" opacity="0.55" />
      <circle cx="79" cy="107" r={eye} fill="#103b38" />
      <circle cx="121" cy="107" r={eye} fill="#103b38" />
      <circle cx="82" cy="103" r="3" fill="#ffffff" />
      <circle cx="124" cy="103" r="3" fill="#ffffff" />
      <circle cx="66" cy="126" r="8" fill="#ff8f73" opacity="0.6" />
      <circle cx="134" cy="126" r="8" fill="#ff8f73" opacity="0.6" />
      <path d={mouth} stroke="#103b38" strokeWidth="5" strokeLinecap="round" fill="none" />
      {mood === "cheer" && (
        <>
          <path d="M28 66 l-8 -10 M172 66 l8 -10 M38 42 l-4 -12 M162 42 l4 -12" stroke="#ffc93c" strokeWidth="5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
