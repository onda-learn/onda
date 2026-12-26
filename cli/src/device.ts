import { type } from 'node:os'

const systems: Partial<Record<NodeJS.Platform, string>> = { darwin: 'macOS', win32: 'Windows', linux: 'Linux' }

/** How the member recognises this machine before they confirm a pairing. */
export function deviceName(hostname: string, platform: NodeJS.Platform): string {
  const system = systems[platform] ?? type()
  const clean = hostname
    .replace(/\.local$/, '')
    // Characters that show nothing. The server refuses them.
    .replace(/[\p{C}\p{Default_Ignorable_Code_Point}\u2800]/gu, '')
    .trim()
  const name = Array.from(clean).slice(0, 80).join('')
  return name ? `${name} (${system})` : system
}
