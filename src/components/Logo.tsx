/**
 * MOK 로고. 가운데 O는 동전: 바깥 원 + 얇은 안쪽 원 + 가운데 가로선 (몫을 나눈다).
 * 단색(currentColor)에서도 읽히도록 선으로만 그린다.
 */
export function CoinMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="16" cy="16" r="13" stroke="currentColor" strokeWidth="4" />
      <circle cx="16" cy="16" r="7.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 16h8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ height = 24, mono = false }: { height?: number; mono?: boolean }) {
  // M, K는 진한 회색, 코인 O는 인디고. mono면 모두 currentColor.
  const letter = mono ? "currentColor" : "#111827";
  const coin = mono ? "currentColor" : "#4F46E5";
  return (
    <svg
      height={height}
      viewBox="0 0 92 32"
      role="img"
      aria-label="MOK (몫)"
      className="block"
    >
      {/* M */}
      <path
        d="M2 29V3h5.2L14 15.6 20.8 3H26v26h-5V12.4l-5.3 9.7h-3.4L7 12.4V29H2z"
        fill={letter}
      />
      {/* 코인 O */}
      <g transform="translate(30 0)" color={coin}>
        <circle cx="16" cy="16" r="12.5" stroke={coin} strokeWidth="4.5" fill="none" />
        <circle cx="16" cy="16" r="6.8" stroke={coin} strokeWidth="1.5" fill="none" />
        <path d="M12.4 16h7.2" stroke={coin} strokeWidth="2.5" strokeLinecap="round" />
      </g>
      {/* K */}
      <path
        d="M66 29V3h5v10.6L80.6 3h6.2L76.6 14.1 87.4 29h-6.1l-8.1-11.4L71 20v9h-5z"
        fill={letter}
      />
    </svg>
  );
}
