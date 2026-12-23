import { NextResponse } from 'next/server'
import { currentVersionReport } from '@/server/privileged/database-version-server'

// An operator or a monitor reads this. It names the image's version and whether the database matches it, nothing else.
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    return NextResponse.json(await currentVersionReport())
  } catch {
    return NextResponse.json({ error: 'unavailable' }, { status: 503 })
  }
}
