import { useId } from 'react'

type Props = {
  className?: string
}

/**
 * アプリのキャラ。アイコンと同じ「窓辺のセキセイインコ」から窓枠だけ外し、
 * とまり木にとまった姿にしたもの。大きさは CSS の width / height で決める。
 *
 * 意味を持たない飾りなので読み上げからは外す。
 */
export function Budgie({ className }: Props) {
  // 同じ画面に複数置くので、clipPath の id が衝突しないようにする。
  // useId() の値はコロンを含み CSS セレクタとして扱えないため落としておく。
  const wingId = `budgie-wing-${useId().replace(/:/g, '')}`

  return (
    <svg
      className={className}
      viewBox="14 16 36 38"
      aria-hidden="true"
      focusable="false"
    >
      {/* とまり木。尾を手前に垂らすため、鳥より先に描く。 */}
      <path
        d="M16 47h32"
        fill="none"
        stroke="#4ade80"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path d="M38 37.5 L49 52 L42.2 51 Z" fill="#6d8cae" />
      <ellipse cx="33" cy="35" rx="10.2" ry="9.2" fill="#9dbad6" />
      <clipPath id={wingId}>
        <ellipse cx="33" cy="35" rx="10.2" ry="9.2" />
      </clipPath>
      <g clipPath={`url(#${wingId})`}>
        <ellipse cx="39" cy="36.5" rx="7" ry="6" fill="#87a6c6" />
      </g>
      <circle cx="24.6" cy="25.8" r="8.2" fill="#ffffff" />
      <circle cx="24.2" cy="32.8" r="1.05" fill="#1b2430" />
      <circle cx="27.6" cy="33.4" r="1.05" fill="#1b2430" />
      <circle cx="22.4" cy="31.4" r="2.1" fill="#27417e" />
      <circle cx="21.9" cy="24.4" r="2" fill="#141c26" />
      <circle cx="21.2" cy="23.7" r="0.72" fill="#ffffff" />
      <path
        d="M19.4 25.8 c-3.2 0.2 -4.8 1.7 -4.7 3.3 c0.1 1.6 1.9 2.7 3.6 2.4 c-1.4 -1.9 -1 -3.9 1.1 -5.7 z"
        fill="#cdbd60"
      />
      <path
        d="M19.6 25 c-2.6 0.3 -4.1 1.3 -4.5 2.5 c1.5 0.6 3.1 0.9 4.8 0.8 c-0.4 -1.1 -0.5 -2.2 -0.3 -3.3 z"
        fill="#4a7fd6"
      />
      <circle cx="17.5" cy="26.6" r="0.6" fill="#1d3160" />
      <path
        d="M30.4 43 v3.4 M35.4 43 v3.4"
        fill="none"
        stroke="#c2a89c"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}
