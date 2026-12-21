import Image from 'next/image'

// May, the whale. Decorative: the text beside it carries the meaning.
export function Mascot({ size = 96 }: { size?: number }) {
  return <Image src="/brand/may.svg" alt="" width={size} height={size} unoptimized className="mb-3 block" />
}
