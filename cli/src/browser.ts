import { spawn } from 'node:child_process'

// No shell: the address comes from a server, and a shell would read its characters.
export function browserCommand(platform: NodeJS.Platform, url: string): [string, string[]] {
  if (platform === 'darwin') return ['open', [url]]
  if (platform === 'win32') return ['rundll32', ['url.dll,FileProtocolHandler', url]]
  return ['xdg-open', [url]]
}

/** Best effort: the command prints the address too, so a failure here changes nothing. */
export function openBrowser(url: string): boolean {
  if (process.env.ONDA_NO_BROWSER) return false
  try {
    const child = spawn(...browserCommand(process.platform, url), {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    })
    child.on('error', () => {})
    child.unref()
    return true
  } catch {
    return false
  }
}
