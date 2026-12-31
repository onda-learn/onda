
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "activity_progress": {
                  Row: {
                    "activity_id": string,"created_at": string,"edition": number,"id": string,"lesson_id": string,"member_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"created_at"?: string,"edition"?: number,"id"?: string,"lesson_id": string,"member_id": string
                  }
                  Update: {
                    "activity_id"?: string,"created_at"?: string,"edition"?: number,"id"?: string,"lesson_id"?: string,"member_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_progress_activity_fk"
      columns: ["activity_id","lesson_id"]
isOneToOne: false
      referencedRelation: "lesson_activities"
      referencedColumns: ["id","lesson_id"]
    },{
      foreignKeyName: "activity_progress_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_progress_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"agent_conversations": {
                  Row: {
                    "agent_key": string,"created_at": string,"id": string,"lesson_id": string | null,"member_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_key": string,"created_at"?: string,"id"?: string,"lesson_id"?: string | null,"member_id": string,"updated_at"?: string
                  }
                  Update: {
                    "agent_key"?: string,"created_at"?: string,"id"?: string,"lesson_id"?: string | null,"member_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "agent_conversations_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agent_conversations_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"agent_messages": {
                  Row: {
                    "content": NonNullable<Json>,"context": Json | null,"conversation_id": string,"created_at": string,"id": string,"member_id": string,"role": string,"run_id": string,"seq": number
                  }
                  ComputedFields: never
                  Insert: {
                    "content": NonNullable<Json>,"context"?: Json | null,"conversation_id": string,"created_at"?: string,"id": string,"member_id": string,"role": string,"run_id": string,"seq"?: never
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"context"?: Json | null,"conversation_id"?: string,"created_at"?: string,"id"?: string,"member_id"?: string,"role"?: string,"run_id"?: string,"seq"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "agent_messages_conversation_fk"
      columns: ["conversation_id","member_id"]
isOneToOne: false
      referencedRelation: "agent_conversations"
      referencedColumns: ["id","member_id"]
    },{
      foreignKeyName: "agent_messages_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agent_messages_run_id_fkey"
      columns: ["run_id"]
isOneToOne: false
      referencedRelation: "agent_runs"
      referencedColumns: ["id"]
    }
                  ]
                },"agent_pairings": {
                  Row: {
                    "address_hash": string,"code": string,"created_at": string,"device": string | null,"expires_at": string,"id": string,"member_id": string | null,"secret_hash": string,"status": string,"updated_at": string,"wrong_entries": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "address_hash": string,"code": string,"created_at"?: string,"device"?: string | null,"expires_at": string,"id"?: string,"member_id"?: string | null,"secret_hash": string,"status"?: string,"updated_at"?: string,"wrong_entries"?: NonNullable<Json>
                  }
                  Update: {
                    "address_hash"?: string,"code"?: string,"created_at"?: string,"device"?: string | null,"expires_at"?: string,"id"?: string,"member_id"?: string | null,"secret_hash"?: string,"status"?: string,"updated_at"?: string,"wrong_entries"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "agent_pairings_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"agent_run_steps": {
                  Row: {
                    "cached_input_tokens": number | null,"content_hash": string | null,"created_at": string,"effect_key": string | null,"ended_at": string,"error_code": string | null,"first_token_at": string | null,"id": string,"input_tokens": number | null,"key": string | null,"kind": string,"member_id": string | null,"model": string | null,"model_class": string | null,"output_tokens": number | null,"position": number,"run_id": string | null,"started_at": string,"topic": string | null,"verdict": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cached_input_tokens"?: number | null,"content_hash"?: string | null,"created_at"?: string,"effect_key"?: string | null,"ended_at": string,"error_code"?: string | null,"first_token_at"?: string | null,"id"?: string,"input_tokens"?: number | null,"key"?: string | null,"kind": string,"member_id"?: string | null,"model"?: string | null,"model_class"?: string | null,"output_tokens"?: number | null,"position": number,"run_id"?: string | null,"started_at": string,"topic"?: string | null,"verdict"?: string | null
                  }
                  Update: {
                    "cached_input_tokens"?: number | null,"content_hash"?: string | null,"created_at"?: string,"effect_key"?: string | null,"ended_at"?: string,"error_code"?: string | null,"first_token_at"?: string | null,"id"?: string,"input_tokens"?: number | null,"key"?: string | null,"kind"?: string,"member_id"?: string | null,"model"?: string | null,"model_class"?: string | null,"output_tokens"?: number | null,"position"?: number,"run_id"?: string | null,"started_at"?: string,"topic"?: string | null,"verdict"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "agent_run_steps_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agent_run_steps_run_id_fkey"
      columns: ["run_id"]
isOneToOne: false
      referencedRelation: "agent_runs"
      referencedColumns: ["id"]
    }
                  ]
                },"agent_runs": {
                  Row: {
                    "agent_key": string,"cancel_requested_at": string | null,"conversation_id": string,"created_at": string,"definition_hash": string,"entry_skill": string | null,"error_code": string | null,"finished_at": string | null,"heartbeat_at": string | null,"id": string,"is_flagged": boolean,"member_id": string,"started_at": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_key": string,"cancel_requested_at"?: string | null,"conversation_id": string,"created_at"?: string,"definition_hash": string,"entry_skill"?: string | null,"error_code"?: string | null,"finished_at"?: string | null,"heartbeat_at"?: string | null,"id"?: string,"is_flagged"?: boolean,"member_id": string,"started_at"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "agent_key"?: string,"cancel_requested_at"?: string | null,"conversation_id"?: string,"created_at"?: string,"definition_hash"?: string,"entry_skill"?: string | null,"error_code"?: string | null,"finished_at"?: string | null,"heartbeat_at"?: string | null,"id"?: string,"is_flagged"?: boolean,"member_id"?: string,"started_at"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "agent_runs_conversation_fk"
      columns: ["conversation_id","member_id"]
isOneToOne: false
      referencedRelation: "agent_conversations"
      referencedColumns: ["id","member_id"]
    },{
      foreignKeyName: "agent_runs_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"companion_journal_entries": {
                  Row: {
                    "body": string,"created_at": string,"day": string,"deleted_at": string | null,"deleted_by": string | null,"id": string,"is_deleted": boolean,"member_id": string,"read_through_seq": number,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"day": string,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"is_deleted"?: boolean,"member_id": string,"read_through_seq": number,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"day"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"is_deleted"?: boolean,"member_id"?: string,"read_through_seq"?: number,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "companion_journal_entries_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"companion_memories": {
                  Row: {
                    "body": string,"created_at": string,"deleted_at": string | null,"deleted_by": string | null,"id": string,"is_deleted": boolean,"member_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"is_deleted"?: boolean,"member_id": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"is_deleted"?: boolean,"member_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "companion_memories_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"course_members": {
                  Row: {
                    "course_id": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"deleted_by": string | null,"id": string,"is_deleted": boolean,"member_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"is_deleted"?: boolean,"member_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "course_id"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"is_deleted"?: boolean,"member_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "course_members_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_members_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"course_treasures": {
                  Row: {
                    "course_id": string,"created_at": string,"cycle": number,"id": string,"item": number,"member_id": string,"opened_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"created_at"?: string,"cycle": number,"id"?: string,"item": number,"member_id": string,"opened_at"?: string | null
                  }
                  Update: {
                    "course_id"?: string,"created_at"?: string,"cycle"?: number,"id"?: string,"item"?: number,"member_id"?: string,"opened_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "course_treasures_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_treasures_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"courses": {
                  Row: {
                    "audience": string,"cover_file_id": string | null,"cover_preset": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"deleted_by": string | null,"description": string | null,"disable_note": string | null,"disabled_at": string | null,"disabled_by": string | null,"has_final_quiz": boolean,"id": string,"is_deleted": boolean,"is_featured": boolean,"public_decline_note": string | null,"public_declined_at": string | null,"public_declined_by": string | null,"public_requested_at": string | null,"published_at": string | null,"status": string,"theme": string,"title": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: string,"cover_file_id"?: string | null,"cover_preset"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"description"?: string | null,"disable_note"?: string | null,"disabled_at"?: string | null,"disabled_by"?: string | null,"has_final_quiz"?: boolean,"id"?: string,"is_deleted"?: boolean,"is_featured"?: boolean,"public_decline_note"?: string | null,"public_declined_at"?: string | null,"public_declined_by"?: string | null,"public_requested_at"?: string | null,"published_at"?: string | null,"status"?: string,"theme"?: string,"title": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "audience"?: string,"cover_file_id"?: string | null,"cover_preset"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"description"?: string | null,"disable_note"?: string | null,"disabled_at"?: string | null,"disabled_by"?: string | null,"has_final_quiz"?: boolean,"id"?: string,"is_deleted"?: boolean,"is_featured"?: boolean,"public_decline_note"?: string | null,"public_declined_at"?: string | null,"public_declined_by"?: string | null,"public_requested_at"?: string | null,"published_at"?: string | null,"status"?: string,"theme"?: string,"title"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "courses_cover_file_id_fkey"
      columns: ["cover_file_id"]
isOneToOne: false
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "courses_created_by_fk"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "courses_disabled_by_fkey"
      columns: ["disabled_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "courses_public_declined_by_fkey"
      columns: ["public_declined_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"files": {
                  Row: {
                    "created_at": string,"created_by": string | null,"deleted_at": string | null,"deleted_by": string | null,"filename": string,"id": string,"is_deleted": boolean,"media_type": string,"purpose": string,"size_bytes": number,"status": string,"updated_at": string,"verified_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"filename": string,"id"?: string,"is_deleted"?: boolean,"media_type": string,"purpose": string,"size_bytes": number,"status"?: string,"updated_at"?: string,"verified_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"filename"?: string,"id"?: string,"is_deleted"?: boolean,"media_type"?: string,"purpose"?: string,"size_bytes"?: number,"status"?: string,"updated_at"?: string,"verified_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"lecture_lessons": {
                  Row: {
                    "course_id": string,"created_at": string,"id": string,"lecture_id": string,"lesson_id": string,"position": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"created_at"?: string,"id"?: string,"lecture_id": string,"lesson_id": string,"position": number,"updated_at"?: string
                  }
                  Update: {
                    "course_id"?: string,"created_at"?: string,"id"?: string,"lecture_id"?: string,"lesson_id"?: string,"position"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lecture_lessons_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_lessons_lecture_fk"
      columns: ["lecture_id","course_id"]
isOneToOne: false
      referencedRelation: "lectures"
      referencedColumns: ["id","course_id"]
    },{
      foreignKeyName: "lecture_lessons_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lectures": {
                  Row: {
                    "course_id": string,"created_at": string,"id": string,"position": number,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"created_at"?: string,"id"?: string,"position": number,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "course_id"?: string,"created_at"?: string,"id"?: string,"position"?: number,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lectures_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_activities": {
                  Row: {
                    "content": NonNullable<Json>,"created_at": string,"description": string | null,"file_id": string | null,"id": string,"is_optional": boolean,"kind": string,"lesson_id": string,"position": number,"retired_at": string | null,"title": string | null,"transcript": Json | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"description"?: string | null,"file_id"?: string | null,"id"?: string,"is_optional"?: boolean,"kind": string,"lesson_id": string,"position": number,"retired_at"?: string | null,"title"?: string | null,"transcript"?: Json | null,"updated_at"?: string
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"description"?: string | null,"file_id"?: string | null,"id"?: string,"is_optional"?: boolean,"kind"?: string,"lesson_id"?: string,"position"?: number,"retired_at"?: string | null,"title"?: string | null,"transcript"?: Json | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_activities_file_id_fkey"
      columns: ["file_id"]
isOneToOne: false
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lesson_activities_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_captions": {
                  Row: {
                    "activity_id": string,"created_at": string,"id": string,"language": string,"lesson_id": string,"passages": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"created_at"?: string,"id"?: string,"language": string,"lesson_id": string,"passages": NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "activity_id"?: string,"created_at"?: string,"id"?: string,"language"?: string,"lesson_id"?: string,"passages"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_captions_activity_fk"
      columns: ["activity_id","lesson_id"]
isOneToOne: false
      referencedRelation: "lesson_activities"
      referencedColumns: ["id","lesson_id"]
    },{
      foreignKeyName: "lesson_captions_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_flashcards": {
                  Row: {
                    "back": string,"created_at": string,"front": string,"id": string,"lesson_id": string,"position": number,"retired_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "back": string,"created_at"?: string,"front": string,"id"?: string,"lesson_id": string,"position": number,"retired_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "back"?: string,"created_at"?: string,"front"?: string,"id"?: string,"lesson_id"?: string,"position"?: number,"retired_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_flashcards_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_passages": {
                  Row: {
                    "activity_id": string | null,"created_at": string,"embedding": string,"embedding_model": string,"id": string,"kind": string,"lesson_id": string,"position": number,"search_text": unknown,"start_seconds": number | null,"text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id"?: string | null,"created_at"?: string,"embedding": string,"embedding_model": string,"id"?: string,"kind": string,"lesson_id": string,"position": number,"search_text"?: never,"start_seconds"?: number | null,"text": string
                  }
                  Update: {
                    "activity_id"?: string | null,"created_at"?: string,"embedding"?: string,"embedding_model"?: string,"id"?: string,"kind"?: string,"lesson_id"?: string,"position"?: number,"search_text"?: never,"start_seconds"?: number | null,"text"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_passages_activity_fk"
      columns: ["activity_id","lesson_id"]
isOneToOne: false
      referencedRelation: "lesson_activities"
      referencedColumns: ["id","lesson_id"]
    },{
      foreignKeyName: "lesson_passages_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_readers": {
                  Row: {
                    "created_at": string,"id": string,"lesson_id": string,"member_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"lesson_id": string,"member_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"lesson_id"?: string,"member_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_readers_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lesson_readers_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_sources": {
                  Row: {
                    "content": NonNullable<Json>,"created_at": string,"created_by": string | null,"file_id": string | null,"id": string,"kind": string,"lesson_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"file_id"?: string | null,"id"?: string,"kind": string,"lesson_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"file_id"?: string | null,"id"?: string,"kind"?: string,"lesson_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_sources_file_id_fkey"
      columns: ["file_id"]
isOneToOne: false
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lesson_sources_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lessons": {
                  Row: {
                    "content_language": string,"created_at": string,"created_by": string | null,"decline_note": string | null,"declined_at": string | null,"declined_by": string | null,"deleted_at": string | null,"deleted_by": string | null,"edition": number,"goal": string | null,"id": string,"is_deleted": boolean,"published_at": string | null,"published_by": string | null,"shared_at": string | null,"status": string,"submitted_at": string | null,"title": string | null,"updated_at": string,"updated_by": string | null,"updates_lesson_id": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "content_language": string,"created_at"?: string,"created_by"?: string | null,"decline_note"?: string | null,"declined_at"?: string | null,"declined_by"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"edition"?: number,"goal"?: string | null,"id"?: string,"is_deleted"?: boolean,"published_at"?: string | null,"published_by"?: string | null,"shared_at"?: string | null,"status"?: string,"submitted_at"?: string | null,"title"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"updates_lesson_id"?: string | null,"version"?: number
                  }
                  Update: {
                    "content_language"?: string,"created_at"?: string,"created_by"?: string | null,"decline_note"?: string | null,"declined_at"?: string | null,"declined_by"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"edition"?: number,"goal"?: string | null,"id"?: string,"is_deleted"?: boolean,"published_at"?: string | null,"published_by"?: string | null,"shared_at"?: string | null,"status"?: string,"submitted_at"?: string | null,"title"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"updates_lesson_id"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "lessons_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lessons_declined_by_fkey"
      columns: ["declined_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lessons_published_by_fkey"
      columns: ["published_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lessons_updates_lesson_id_fkey"
      columns: ["updates_lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"members": {
                  Row: {
                    "avatar": string | null,"created_at": string,"deleted_at": string | null,"deleted_by": string | null,"display_name": string | null,"id": string,"is_admin": boolean,"is_deleted": boolean,"locale": string | null,"nickname": string | null,"status": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"display_name"?: string | null,"id": string,"is_admin"?: boolean,"is_deleted"?: boolean,"locale"?: string | null,"nickname"?: string | null,"status"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "avatar"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"display_name"?: string | null,"id"?: string,"is_admin"?: boolean,"is_deleted"?: boolean,"locale"?: string | null,"nickname"?: string | null,"status"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"question_attempts": {
                  Row: {
                    "created_at": string,"id": string,"is_correct": boolean,"lesson_id": string,"member_id": string,"question_id": string,"response": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"is_correct": boolean,"lesson_id": string,"member_id": string,"question_id": string,"response": NonNullable<Json>
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_correct"?: boolean,"lesson_id"?: string,"member_id"?: string,"question_id"?: string,"response"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "question_attempts_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "question_attempts_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "question_attempts_question_fk"
      columns: ["question_id","lesson_id"]
isOneToOne: false
      referencedRelation: "quiz_questions"
      referencedColumns: ["id","lesson_id"]
    }
                  ]
                },"quiz_question_keys": {
                  Row: {
                    "created_at": string,"key": NonNullable<Json>,"lesson_id": string,"question_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"key": NonNullable<Json>,"lesson_id": string,"question_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"key"?: NonNullable<Json>,"lesson_id"?: string,"question_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_question_keys_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_question_keys_question_fk"
      columns: ["question_id","lesson_id"]
isOneToOne: false
      referencedRelation: "quiz_questions"
      referencedColumns: ["id","lesson_id"]
    }
                  ]
                },"quiz_questions": {
                  Row: {
                    "activity_id": string,"content": NonNullable<Json>,"created_at": string,"id": string,"kind": string,"lesson_id": string,"position": number,"retired_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"content": NonNullable<Json>,"created_at"?: string,"id"?: string,"kind": string,"lesson_id": string,"position": number,"retired_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "activity_id"?: string,"content"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"kind"?: string,"lesson_id"?: string,"position"?: number,"retired_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_questions_activity_fk"
      columns: ["activity_id","lesson_id"]
isOneToOne: false
      referencedRelation: "lesson_activities"
      referencedColumns: ["id","lesson_id"]
    },{
      foreignKeyName: "quiz_questions_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"review_items": {
                  Row: {
                    "created_at": string,"due_at": string,"flashcard_id": string | null,"id": string,"last_rated_at": string | null,"lesson_id": string,"member_id": string,"question_id": string | null,"schedule": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"due_at": string,"flashcard_id"?: string | null,"id"?: string,"last_rated_at"?: string | null,"lesson_id": string,"member_id": string,"question_id"?: string | null,"schedule"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"due_at"?: string,"flashcard_id"?: string | null,"id"?: string,"last_rated_at"?: string | null,"lesson_id"?: string,"member_id"?: string,"question_id"?: string | null,"schedule"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_items_flashcard_fk"
      columns: ["flashcard_id","lesson_id"]
isOneToOne: false
      referencedRelation: "lesson_flashcards"
      referencedColumns: ["id","lesson_id"]
    },{
      foreignKeyName: "review_items_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_items_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_items_question_fk"
      columns: ["question_id","lesson_id"]
isOneToOne: false
      referencedRelation: "quiz_questions"
      referencedColumns: ["id","lesson_id"]
    }
                  ]
                },"review_ratings": {
                  Row: {
                    "attempt_id": string | null,"created_at": string,"ends_review": boolean,"id": string,"member_id": string,"rating": string,"review_item_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt_id"?: string | null,"created_at"?: string,"ends_review"?: boolean,"id": string,"member_id": string,"rating": string,"review_item_id": string
                  }
                  Update: {
                    "attempt_id"?: string | null,"created_at"?: string,"ends_review"?: boolean,"id"?: string,"member_id"?: string,"rating"?: string,"review_item_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_ratings_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: true
      referencedRelation: "question_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_ratings_item_fk"
      columns: ["review_item_id","member_id"]
isOneToOne: false
      referencedRelation: "review_items"
      referencedColumns: ["id","member_id"]
    },{
      foreignKeyName: "review_ratings_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"signup_domains": {
                  Row: {
                    "created_at": string,"domain": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"domain": string
                  }
                  Update: {
                    "created_at"?: string,"domain"?: string
                  }
                  Relationships: [
                    
                  ]
                },"signup_requests": {
                  Row: {
                    "email": string,"requested_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "email": string,"requested_at"?: string
                  }
                  Update: {
                    "email"?: string,"requested_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_lesson_share":
{ Args: { "p_lesson": string }; Returns: undefined
                           },
"add_review_items":
{ Args: { "p_due_at": string,"p_lesson": string,"p_member": string }; Returns: undefined
                           },
"answer_agent_pairing":
{ Args: { "p_answer": string,"p_code": string,"p_member": string }; Returns: string
                           },
"approve_lesson":
{ Args: { "p_lesson": string,"p_version": number }; Returns: undefined
                           },
"approve_public_course":
{ Args: { "p_course": string }; Returns: undefined
                           },
"arrange_course":
{ Args: { "p_course": string,"p_lectures": Json }; Returns: undefined
                           },
"claim_agent_pairing":
{ Args: { "p_secret_hash": string }; Returns: {
              "member_id": string,"status": string
            }[]
                           },
"claim_signup_request":
{ Args: { "p_email": string }; Returns: string
                           },
"companion_removed_memories":
{ Args: { "p_limit": number,"p_since": string }; Returns: {
              "body": string,"deleted_at": string
            }[]
                           },
"complete_activity":
{ Args: { "p_activity": string,"p_due_at": string,"p_lesson": string,"p_member": string }; Returns: undefined
                           },
"copy_lesson":
{ Args: { "p_lesson": string }; Returns: string
                           },
"course_candidates":
{ Args: { "p_course": string,"p_search": string }; Returns: {
              "added": boolean,"email": string,"id": string,"name": string
            }[]
                           },
"course_learning_counts":
{ Args: { "p_course": string }; Returns: {
              "finished": number,"hidden": boolean,"members": number,"started": number
            }[]
                           },
"course_lesson_counts":
{ Args: { "p_course": string }; Returns: {
              "finished": number,"hidden": boolean,"lesson_id": string
            }[]
                           },
"course_member_names":
{ Args: { "p_after_at": string,"p_after_id": string,"p_course": string,"p_limit": number }; Returns: {
              "created_at": string,"id": string,"name": string
            }[]
                           },
"course_preview":
{ Args: { "p_course": string }; Returns: {
              "description": string,"owner_display_name": string,"title": string
            }[]
                           },
"courses_page":
{ Args: { "p_after_group"?: number,"p_after_id"?: string,"p_after_order"?: number,"p_after_title"?: string,"p_limit"?: number,"p_search"?: string }; Returns: {
              "done_count": number,"id": string,"position_group": number,"published_order": number,"started": boolean,"stop_count": number,"theme": string,"title": string
            }[]
                           },
"courses_to_review":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"owner_display_name": string,"public_requested_at": string,"title": string
            }[]
                           },
"decline_lesson":
{ Args: { "p_lesson": string,"p_note": string,"p_version": number }; Returns: undefined
                           },
"decline_public_course":
{ Args: { "p_course": string,"p_note": string }; Returns: undefined
                           },
"disable_course":
{ Args: { "p_course": string,"p_note": string }; Returns: undefined
                           },
"enable_course":
{ Args: { "p_course": string }; Returns: undefined
                           },
"join_course":
{ Args: { "p_course": string }; Returns: undefined
                           },
"latest_migration_version":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"learning_return_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "members_multi_day": number,"members_one_day": number
            }[]
                           },
"lesson_author":
{ Args: { "p_lesson": string }; Returns: {
              "avatar": string,"display_name": string
            }[]
                           },
"lesson_learning_counts":
{ Args: { "p_lesson": string }; Returns: {
              "finished": number,"hidden": boolean,"started": number
            }[]
                           },
"lessons_page":
{ Args: { "p_after_id"?: string,"p_after_title"?: string,"p_limit"?: number,"p_search"?: string }; Returns: {
              "activity_count": number,"completed_count": number,"courses": Json,"id": string,"title": string
            }[]
                           },
"lessons_to_review":
{ Args: Record<PropertyKey, never>; Returns: {
              "author_name": string,"id": string,"is_update": boolean,"shared_at": string,"title": string
            }[]
                           },
"member_list":
{ Args: Record<PropertyKey, never>; Returns: {
              "avatar": string,"id": string,"items": (number)[],"name": string,"place": number
            }[]
                           },
"member_ocean":
{ Args: { "p_member": string }; Returns: {
              "avatar": string,"items": (number)[],"name": string,"pieces": number
            }[]
                           },
"my_course_treasures":
{ Args: { "p_lesson"?: string }; Returns: {
              "course_id": string,"created_at": string,"id": string,"item": number,"opened_at": string,"title": string
            }[]
                           },
"open_course_treasure":
{ Args: { "p_id": string }; Returns: number
                           },
"publish_course":
{ Args: { "p_course": string }; Returns: undefined
                           },
"request_agent_run_stop":
{ Args: { "p_run_id": string }; Returns: undefined
                           },
"request_public_course":
{ Args: { "p_course": string }; Returns: undefined
                           },
"review_session":
{ Args: { "p_day_end": string,"p_day_start": string,"p_now": string }; Returns: {
              "back": string,"flashcard_id": string,"front": string,"item_id": string,"lesson_id": string,"question": Json,"question_id": string
            }[]
                           },
"save_lesson_document":
{ Args: { "p_document": Json,"p_lesson_id": string,"p_version": number }; Returns: number
                           },
"save_lesson_draft":
{ Args: { "p_basics"?: Json,"p_flashcards"?: Json,"p_labels"?: Json,"p_lesson_id": string,"p_notes"?: Json,"p_questions"?: Json,"p_slides"?: Json,"p_version": number }; Returns: number
                           },
"search_lesson_passages":
{ Args: { "match_count"?: number,"query_embedding": string,"query_model": string,"query_text": string }; Returns: {
              "activity_id": string,"id": string,"kind": string,"lesson_id": string,"position": number,"score": number,"start_seconds": number,"text": string
            }[]
                           },
"set_agent_session_end":
{ Args: { "p_end": string,"p_first": boolean,"p_session": string }; Returns: boolean
                           },
"set_course_cover":
{ Args: { "p_course": string,"p_file": string,"p_preset": string }; Returns: undefined
                           },
"share_lesson":
{ Args: { "p_lesson": string,"p_version": number }; Returns: string
                           },
"shared_lesson_preview":
{ Args: { "p_lesson": string }; Returns: {
              "avatar": string,"display_name": string,"goal": string,"title": string
            }[]
                           },
"start_agent_opener":
{ Args: { "p_agent_key": string,"p_definition_hash": string,"p_entry_skill": string,"p_time_zone": string }; Returns: string
                           },
"start_agent_pairing":
{ Args: { "p_address_hash": string,"p_code": string,"p_device"?: string,"p_secret_hash": string }; Returns: string
                           },
"start_agent_run":
{ Args: { "p_agent_key": string,"p_context"?: Json,"p_definition_hash": string,"p_entry_skill"?: string,"p_lesson_id"?: string,"p_message_id": string,"p_text": string }; Returns: string
                           },
"start_first_meeting":
{ Args: { "p_agent_key": string,"p_definition_hash": string,"p_entry_skill": string }; Returns: string
                           },
"start_lesson_update":
{ Args: { "p_lesson": string }; Returns: string
                           },
"store_review_rating":
{ Args: { "p_attempt"?: string,"p_day_end": string,"p_day_start": string,"p_due_at": string,"p_id": string,"p_item": string,"p_member": string,"p_now": string,"p_rating": string,"p_schedule": Json }; Returns: Json
                           },
"unpublish_course":
{ Args: { "p_course": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
