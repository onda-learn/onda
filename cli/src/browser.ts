import { spawn } from 'node:child_process'

// No shell: the address comes from a server, and a shell would read its characters.
export function browserCommand(platform: NodeJS.Platform, url: string): [string, string[]] {
  if (platform === 'darwin') return ['open', [url]]
  // Windows searches the current folder first, and a cloned repository could hold a rundll32.exe.
  if (platform === 'win32') {
    const rundll32 = `${process.env.SystemRoot ?? 'C:\\Windows'}\\System32\\rundll32.exe`
    return [rundll32, ['url.dll,FileProtocolHandler', url]]
  }
  return ['xdg-open', [url]]
}

function launch([command, args]: [string, string[]]): Promise<boolean> {
  return new Promise((done) => {
    if (process.env.ONDA_NO_BROWSER) return done(false)
    try {
      const child = spawn(command, args, {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      })
      child.on('error', () => done(false))
      child.on('spawn', () => {
        child.unref()
        done(true)
      })
    } catch {
      done(false)
    }
  })
}

/** Best effort: the command prints the address too, so a failure here changes nothing. */
export const openBrowser = (url: string) => launch(browserCommand(process.platform, url))

/** Brings back the macOS app that started the tool, so the member leaves the browser. */
export function focusApp(): Promise<boolean> {
  const id = process.env.__CFBundleIdentifier
  // A leading dash would be read by `open` as an option.
  if (process.platform !== 'darwin' || !id || !/^[A-Za-z0-9][A-Za-z0-9.-]*$/.test(id)) return Promise.resolve(false)
  return launch(['open', ['-b', id]])
}
