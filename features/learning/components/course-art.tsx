import Image from 'next/image'
import type { Theme } from '@/features/learning/theme'

// One landmark of each theme stands for its course. The artwork is decorative; the text names the course.
const ART: Record<Theme, string> = { islands: 'islands/palm', mountains: 'mountains/camp', space: 'space/luna' }

// The course's cover fills the box. Without one, its theme artwork stands on a tile. `className` sizes the box.
export function CourseArt({ theme, cover, className = '' }: { theme: Theme; cover?: string; className?: string }) {
  return (
    <span className={`relative flex items-center justify-center overflow-hidden rounded-md bg-tile ${className}`}>
      {cover ? (
        <Image src={cover} alt="" fill sizes="(min-width: 761px) 240px, 50vw" unoptimized className="object-cover" />
      ) : (
        <Image src={`/journey/${ART[theme]}.svg`} alt="" width={56} height={56} unoptimized className="h-14 w-auto" />
      )}
    </span>
  )
}
