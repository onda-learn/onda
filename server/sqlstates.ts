// The one list of custom SQLSTATE values (ADR-0011). Take the next free value from here.
export const sqlstates = {
  telemetryRefused: 'ON001',
  agentMemberNotActive: 'ON002',
  agentMessageInvalid: 'ON003',
  agentLessonUnreadable: 'ON004',
  agentRunActive: 'ON005',
  agentQueueMissing: 'ON006',
  agentRunNotFound: 'ON007',
  reviewItemMissing: 'ON008',
  reviewItemNotDue: 'ON009',
  reviewDayFull: 'ON010',
  reviewLessonGone: 'ON011',
  draftNotSavable: 'ON012',
  draftVersionStale: 'ON013',
} as const
