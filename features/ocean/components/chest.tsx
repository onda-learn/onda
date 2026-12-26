import { treasureImage, type TreasureId } from '../services/treasures'
import styles from './treasure.module.css'

export function Chest({ item }: { item: TreasureId | null }) {
  const open = !!item
  return (
    <svg
      viewBox="0 0 400 250"
      className="absolute inset-0 size-full"
      stroke="#192449"
      strokeWidth="3.5"
      strokeLinejoin="round"
    >
      <defs>
        <radialGradient id="ray" gradientUnits="userSpaceOnUse" cx="200" cy="71" r="190">
          <stop offset=".2" stopColor="#fffbd0" stopOpacity=".95" />
          <stop offset="1" stopColor="#ffd84a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gold" x2="0" y2="1">
          <stop stopColor="#fff8ad" />
          <stop offset=".45" stopColor="#ffce35" />
          <stop offset="1" stopColor="#f78c0a" />
        </linearGradient>
        <linearGradient id="wood" x2="0" y2="1">
          <stop stopColor="#fc9163" />
          <stop offset=".36" stopColor="#ce5136" />
          <stop offset="1" stopColor="#792b41" />
        </linearGradient>
        <radialGradient id="beam">
          <stop stopColor="#fff" />
          <stop offset=".42" stopColor="#fff695" stopOpacity=".82" />
          <stop offset="1" stopColor="#ffe454" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* The halo stands behind the chest and the prize, so neither loses contrast. */}
      {open && (
        <g className={styles.halo} stroke="none" fill="url(#ray)">
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 30} 200 71)`}
              d={i % 2 ? 'M200 71L187 -119H213Z' : 'M200 71L180 -119H220Z'}
            />
          ))}
        </g>
      )}
      <ellipse cx="200" cy="220" rx="92" ry="12" stroke="none" fill="#112257" opacity=".32" />
      <g className={styles.box}>
        <path d="M119 144L133 111H267L281 144Z" fill="#552641" stroke="#ffbe2f" strokeWidth="6" />
        <path d="M129 140Q141 116 159 131Q170 112 188 133Q210 110 226 131Q250 114 271 140Z" fill="url(#gold)" />
        <g className={styles.lid}>
          <path d="M120 150V119Q120 87 151 87H249Q280 87 280 119V150Z" fill="url(#wood)" />
          <path d="M122 120H278" stroke="#8f3532" />
          <path
            d="M119 150V119Q119 86 151 86H249Q281 86 281 119V150H264V119Q264 98 245 98H155Q136 98 136 119V150Z"
            fill="url(#gold)"
          />
          <path d="M151 110H233" stroke="#ffb785" strokeLinecap="round" strokeWidth="5" />
        </g>
        <rect x="119" y="143" width="162" height="74" rx="9" fill="url(#wood)" />
        <path d="M120 181H280" stroke="#742638" />
        <path fill="url(#gold)" d="M119 147H135V203H265V147H281V210Q281 218 273 218H127Q119 218 119 210Z" />
        <rect x="114" y="139" width="172" height="16" rx="5" fill="url(#gold)" />
        {[128, 272].map((x) => (
          <circle key={x} cx={x} cy="146" r="3" fill="#93441d" stroke="none" />
        ))}
        <path d="M179 141L200 132L221 141V163Q221 178 200 186Q179 178 179 163Z" fill="url(#gold)" />
        {open ? (
          <path d="M200 144L212 157L200 173L188 157Z" fill="#4fe4db" />
        ) : (
          <path d="M197 159a7 7 0 1 1 6 0L206 171H194Z" fill="#2c2544" stroke="none" />
        )}
      </g>
      <circle className={styles.light} cx="200" cy="87" r="110" stroke="none" fill="url(#beam)" />
      {item && <image className={styles.prize} href={treasureImage(item)} x="136" y="7" width="128" height="128" />}
      <g className={styles.stars} stroke="none" fill="#fff9ac">
        {['100 101', '297 64', '308 163', '149 43', '86 181', '268 105'].map((pos) => (
          <path key={pos} transform={`translate(${pos})`} d="M0-13Q1-2 10 0Q1 2 0 13Q-1 2-10 0Q-1-2 0-13" />
        ))}
      </g>
    </svg>
  )
}
