import 'server-only'
import { createServiceClient } from '@/server/privileged/service-client'
import { versionReport } from '@/server/privileged/database-version'

// Binds the service client for the app. Tests call database-version.ts with their own.
export const currentVersionReport = () => versionReport(createServiceClient())
