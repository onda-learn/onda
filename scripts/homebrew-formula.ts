import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

// Usage: node scripts/homebrew-formula.ts <version> <tgz-file> [url]
// Writes Formula/onda.rb for the Homebrew tap to stdout. A formula and not a cask: Apple does not check its files.

export function formula(version: string, file: string, url?: string): string {
  const address = url ?? `https://github.com/onda-learn/onda/releases/download/v${version}/onda-cli-${version}.tgz`
  // Both go into Ruby strings, so neither may end one or start an interpolation.
  if (!/^\d+\.\d+\.\d+$/.test(version) || /["\\#\s]/.test(address)) throw new Error(`bad version or url: ${address}`)
  const sha256 = createHash('sha256').update(readFileSync(file)).digest('hex')
  return `class Onda < Formula
  desc "Command-line tool for your agent to work in Onda"
  homepage "https://github.com/onda-learn/onda"
  url "${address}"
  sha256 "${sha256}"
  license :cannot_represent

  depends_on "node"

  def install
    libexec.install Dir["*"]
    (bin/"onda").write <<~SH
      #!/bin/sh
      exec "#{formula_opt_bin("node")}/node" "#{libexec}/dist/main.js" "$@"
    SH
  end

  test do
    assert_match "connect start", shell_output("#{bin}/onda commands")
  end
end
`
}

if (import.meta.main) {
  const [version = '', file = '', url] = process.argv.slice(2)
  process.stdout.write(formula(version, file, url))
}
