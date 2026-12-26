import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import * as files from '@/server/privileged/member-files'
import { createServiceClient } from '@/server/privileged/service-client'
import type { Database } from '@/server/supabase/database.types'

// Binds the service client for the app. `member` is the caller's own client, which proves that they are still active.
type Member = SupabaseClient<Database>
const deps = (member: Member) => ({ member, service: createServiceClient() })

export const requestUpload = (member: Member, memberId: string, input: files.FileInput) =>
  files.requestUpload(deps(member), memberId, input)
export const requestLink = (member: Member, memberId: string, fileId: string) =>
  files.requestLink(deps(member), memberId, fileId)
export const verifyUpload = (member: Member, memberId: string, fileId: string) =>
  files.verifyUpload(deps(member), memberId, fileId)
export const ownFiles = (memberId: string, purpose: files.UploadPurpose, ids: string[]) =>
  files.ownFiles(createServiceClient(), memberId, purpose, ids)
