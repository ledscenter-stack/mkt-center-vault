/**
 * Arte do ícone do app para next/og (ImageResponse). Mesmo desenho do LogoMark.
 * `safeArea` encolhe o símbolo para ícones "maskable" (Android recorta as bordas).
 */
export function AppIconArt({ size, safeArea = false }: { size: number; safeArea?: boolean }) {
  const mark = Math.round(size * (safeArea ? 0.5 : 0.66));
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#1268C5",
      }}
    >
      <svg width={mark} height={mark} viewBox="6 5 20 22">
        <path
          d="M16 6.5 8.5 9.2v6.1c0 4.6 3.1 8.6 7.5 10.2 4.4-1.6 7.5-5.6 7.5-10.2V9.2L16 6.5Z"
          fill="none"
          stroke="#fff"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="14.6" r="2.2" fill="#fff" />
        <path d="M16 16.4v3.6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </div>
  );
}
