export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      administrative_escalations: {
        Row: {
          assigned_override_approver_id: string | null
          blocked_step_order: number | null
          created_at: string
          id: string
          reason_code: string
          reason_detail: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_override_approver_id?: string | null
          blocked_step_order?: number | null
          created_at?: string
          id?: string
          reason_code: string
          reason_detail: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          submission_id: string
        }
        Update: {
          assigned_override_approver_id?: string | null
          blocked_step_order?: number | null
          created_at?: string
          id?: string
          reason_code?: string
          reason_detail?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "administrative_escalations_assigned_override_approver_id_fkey"
            columns: ["assigned_override_approver_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "administrative_escalations_assigned_override_approver_id_fkey"
            columns: ["assigned_override_approver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "administrative_escalations_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "administrative_escalations_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "administrative_escalations_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_rule_steps: {
        Row: {
          approver_level: string
          created_at: string
          default_approver_id: string | null
          id: string
          role_label: string
          rule_id: string
          step_order: number
          subtitle: string
        }
        ComputedFields: never
        Insert: {
          approver_level: string
          created_at?: string
          default_approver_id?: string | null
          id?: string
          role_label: string
          rule_id: string
          step_order: number
          subtitle: string
        }
        Update: {
          approver_level?: string
          created_at?: string
          default_approver_id?: string | null
          id?: string
          role_label?: string
          rule_id?: string
          step_order?: number
          subtitle?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_rule_steps_default_approver_id_fkey"
            columns: ["default_approver_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_rule_steps_default_approver_id_fkey"
            columns: ["default_approver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_rule_steps_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "approval_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_rules: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          effective_from: string
          effective_to: string | null
          id: string
          is_active: boolean
          is_demo_assumption: boolean
          max_amount: number | null
          min_amount: number
          name: string
          rule_code: string
          source_change_request_id: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          is_active?: boolean
          is_demo_assumption?: boolean
          max_amount?: number | null
          min_amount: number
          name: string
          rule_code: string
          source_change_request_id?: string | null
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          is_active?: boolean
          is_demo_assumption?: boolean
          max_amount?: number | null
          min_amount?: number
          name?: string
          rule_code?: string
          source_change_request_id?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "approval_rules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_rules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_rules_source_change_request_id_fkey"
            columns: ["source_change_request_id"]
            isOneToOne: false
            referencedRelation: "rule_change_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_export_batches: {
        Row: {
          exported_at: string
          exported_by_worker: string
          external_object_uri: string
          external_provider: string
          from_seq_no: number
          id: string
          record_count: number
          sha256_digest: string
          status: string
          to_seq_no: number
        }
        ComputedFields: never
        Insert: {
          exported_at?: string
          exported_by_worker: string
          external_object_uri: string
          external_provider: string
          from_seq_no: number
          id?: string
          record_count: number
          sha256_digest: string
          status?: string
          to_seq_no: number
        }
        Update: {
          exported_at?: string
          exported_by_worker?: string
          external_object_uri?: string
          external_provider?: string
          from_seq_no?: number
          id?: string
          record_count?: number
          sha256_digest?: string
          status?: string
          to_seq_no?: number
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string
          actor_name_snapshot: string
          actor_role_snapshot: string
          after_state: Json | null
          before_state: Json | null
          created_at: string
          event_category: string
          id: string
          metadata: NonNullable<Json>
          new_status: string | null
          note: string
          old_status: string | null
          seq_no: number
          submission_id: string | null
          submission_number_snapshot: string | null
          submission_title_snapshot: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          actor_name_snapshot: string
          actor_role_snapshot: string
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          event_category: string
          id?: string
          metadata?: NonNullable<Json>
          new_status?: string | null
          note?: string
          old_status?: string | null
          seq_no?: never
          submission_id?: string | null
          submission_number_snapshot?: string | null
          submission_title_snapshot?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          actor_name_snapshot?: string
          actor_role_snapshot?: string
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          event_category?: string
          id?: string
          metadata?: NonNullable<Json>
          new_status?: string | null
          note?: string
          old_status?: string | null
          seq_no?: never
          submission_id?: string | null
          submission_number_snapshot?: string | null
          submission_title_snapshot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      authority_delegations: {
        Row: {
          created_at: string
          created_by: string
          delegate_id: string
          delegator_id: string
          id: string
          reason: string
          revoked_at: string | null
          revoked_by: string | null
          role: string
          status: string
          unit_id: string | null
          valid_from: string
          valid_until: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          delegate_id: string
          delegator_id: string
          id?: string
          reason: string
          revoked_at?: string | null
          revoked_by?: string | null
          role: string
          status?: string
          unit_id?: string | null
          valid_from: string
          valid_until: string
        }
        Update: {
          created_at?: string
          created_by?: string
          delegate_id?: string
          delegator_id?: string
          id?: string
          reason?: string
          revoked_at?: string | null
          revoked_by?: string | null
          role?: string
          status?: string
          unit_id?: string | null
          valid_from?: string
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "authority_delegations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authority_delegations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authority_delegations_delegate_id_fkey"
            columns: ["delegate_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authority_delegations_delegate_id_fkey"
            columns: ["delegate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authority_delegations_delegator_id_fkey"
            columns: ["delegator_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authority_delegations_delegator_id_fkey"
            columns: ["delegator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authority_delegations_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authority_delegations_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authority_delegations_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      break_glass_sessions: {
        Row: {
          access_scope: string
          approved_by: string | null
          created_at: string
          escalated_to_user_id: string | null
          expires_at: string | null
          id: string
          incident_ticket_ref: string
          overdue_marked_at: string | null
          post_review_status: string | null
          reason: string
          rejected_by: string | null
          requester_id: string
          review_due_at: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revoked_at: string | null
          revoked_by: string | null
          session_ended_at: string | null
          status: string
          target_submission_id: string | null
          valid_from: string | null
        }
        ComputedFields: never
        Insert: {
          access_scope: string
          approved_by?: string | null
          created_at?: string
          escalated_to_user_id?: string | null
          expires_at?: string | null
          id?: string
          incident_ticket_ref: string
          overdue_marked_at?: string | null
          post_review_status?: string | null
          reason: string
          rejected_by?: string | null
          requester_id: string
          review_due_at?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          session_ended_at?: string | null
          status?: string
          target_submission_id?: string | null
          valid_from?: string | null
        }
        Update: {
          access_scope?: string
          approved_by?: string | null
          created_at?: string
          escalated_to_user_id?: string | null
          expires_at?: string | null
          id?: string
          incident_ticket_ref?: string
          overdue_marked_at?: string | null
          post_review_status?: string | null
          reason?: string
          rejected_by?: string | null
          requester_id?: string
          review_due_at?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          session_ended_at?: string | null
          status?: string
          target_submission_id?: string | null
          valid_from?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "break_glass_sessions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_sessions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_sessions_escalated_to_user_id_fkey"
            columns: ["escalated_to_user_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_sessions_escalated_to_user_id_fkey"
            columns: ["escalated_to_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_sessions_rejected_by_fkey"
            columns: ["rejected_by"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_sessions_rejected_by_fkey"
            columns: ["rejected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_sessions_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_sessions_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_sessions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_sessions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_sessions_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_sessions_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_sessions_target_submission_id_fkey"
            columns: ["target_submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          read_at: string | null
          recipient_id: string
          submission_id: string | null
          title: string
          tone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          read_at?: string | null
          recipient_id: string
          submission_id?: string | null
          title: string
          tone?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          read_at?: string | null
          recipient_id?: string
          submission_id?: string | null
          title?: string
          tone?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_bg: string
          avatar_initials: string
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          job_title: string
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_bg?: string
          avatar_initials?: string
          created_at?: string
          email: string
          full_name: string
          id: string
          is_active?: boolean
          job_title?: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          avatar_bg?: string
          avatar_initials?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          job_title?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      role_assignments: {
        Row: {
          assigned_by: string | null
          created_at: string
          id: string
          is_active: boolean
          policy_capability: string | null
          revoked_at: string | null
          role: string
          unit_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          policy_capability?: string | null
          revoked_at?: string | null
          role: string
          unit_id?: string | null
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          policy_capability?: string | null
          revoked_at?: string | null
          role?: string
          unit_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_assignments_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rule_change_requests: {
        Row: {
          change_reason: string
          checker_id: string | null
          created_at: string
          decided_at: string | null
          decision_note: string | null
          effective_from: string
          id: string
          maker_id: string
          proposed_payload: NonNullable<Json>
          proposed_version: number
          status: string
          target_rule_code: string
        }
        ComputedFields: never
        Insert: {
          change_reason: string
          checker_id?: string | null
          created_at?: string
          decided_at?: string | null
          decision_note?: string | null
          effective_from: string
          id?: string
          maker_id: string
          proposed_payload: NonNullable<Json>
          proposed_version: number
          status?: string
          target_rule_code: string
        }
        Update: {
          change_reason?: string
          checker_id?: string | null
          created_at?: string
          decided_at?: string | null
          decision_note?: string | null
          effective_from?: string
          id?: string
          maker_id?: string
          proposed_payload?: NonNullable<Json>
          proposed_version?: number
          status?: string
          target_rule_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "rule_change_requests_checker_id_fkey"
            columns: ["checker_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rule_change_requests_checker_id_fkey"
            columns: ["checker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rule_change_requests_maker_id_fkey"
            columns: ["maker_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rule_change_requests_maker_id_fkey"
            columns: ["maker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_approvals: {
        Row: {
          approver_level: string
          assigned_approver_id: string | null
          assigned_approver_name_snapshot: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          delegation_id: string | null
          escalation_reason: string | null
          id: string
          is_escalated: boolean
          original_approver_level: string | null
          role_label_snapshot: string
          status: string
          step_order: number
          submission_id: string
          subtitle_snapshot: string
        }
        ComputedFields: never
        Insert: {
          approver_level: string
          assigned_approver_id?: string | null
          assigned_approver_name_snapshot: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          delegation_id?: string | null
          escalation_reason?: string | null
          id?: string
          is_escalated?: boolean
          original_approver_level?: string | null
          role_label_snapshot: string
          status?: string
          step_order: number
          submission_id: string
          subtitle_snapshot: string
        }
        Update: {
          approver_level?: string
          assigned_approver_id?: string | null
          assigned_approver_name_snapshot?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          delegation_id?: string | null
          escalation_reason?: string | null
          id?: string
          is_escalated?: boolean
          original_approver_level?: string | null
          role_label_snapshot?: string
          status?: string
          step_order?: number
          submission_id?: string
          subtitle_snapshot?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_approvals_assigned_approver_id_fkey"
            columns: ["assigned_approver_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_approvals_assigned_approver_id_fkey"
            columns: ["assigned_approver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_approvals_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_approvals_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_approvals_delegation_id_fkey"
            columns: ["delegation_id"]
            isOneToOne: false
            referencedRelation: "authority_delegations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_approvals_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_attachments: {
        Row: {
          created_at: string
          file_name: string
          id: string
          is_demo_placeholder: boolean
          mime_type: string
          size_bytes: number
          storage_bucket: string
          storage_path: string | null
          submission_id: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          is_demo_placeholder?: boolean
          mime_type: string
          size_bytes: number
          storage_bucket?: string
          storage_path?: string | null
          submission_id: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          is_demo_placeholder?: boolean
          mime_type?: string
          size_bytes?: number
          storage_bucket?: string
          storage_path?: string | null
          submission_id?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_attachments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_attachments_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_attachments_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_timeline_events: {
        Row: {
          actor_display_name: string
          actor_role_label: string
          event_type: string
          id: string
          new_status: string
          occurred_at: string
          old_status: string | null
          submission_id: string
          summary_note: string
        }
        ComputedFields: never
        Insert: {
          actor_display_name: string
          actor_role_label: string
          event_type: string
          id?: string
          new_status: string
          occurred_at?: string
          old_status?: string | null
          submission_id: string
          summary_note: string
        }
        Update: {
          actor_display_name?: string
          actor_role_label?: string
          event_type?: string
          id?: string
          new_status?: string
          occurred_at?: string
          old_status?: string | null
          submission_id?: string
          summary_note?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_timeline_events_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          amount: number
          applicant_id: string
          completed_at: string | null
          created_at: string
          current_step_order: number | null
          description: string
          hold_reason: string | null
          id: string
          rule_id: string
          rule_name_snapshot: string
          rule_version: number
          status: string
          submission_number: string
          submission_type: string
          submitted_at: string | null
          title: string
          unit_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          applicant_id: string
          completed_at?: string | null
          created_at?: string
          current_step_order?: number | null
          description: string
          hold_reason?: string | null
          id?: string
          rule_id: string
          rule_name_snapshot: string
          rule_version: number
          status?: string
          submission_number: string
          submission_type: string
          submitted_at?: string | null
          title: string
          unit_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          applicant_id?: string
          completed_at?: string | null
          created_at?: string
          current_step_order?: number | null
          description?: string
          hold_reason?: string | null
          id?: string
          rule_id?: string
          rule_name_snapshot?: string
          rule_version?: number
          status?: string
          submission_number?: string
          submission_type?: string
          submitted_at?: string | null
          title?: string
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "directory_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "approval_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      units: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      directory_profiles: {
        Row: {
          avatar_bg: string | null
          avatar_initials: string | null
          full_name: string | null
          id: string | null
          is_active: boolean | null
          job_title: string | null
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_bg?: string | null
          avatar_initials?: string | null
          full_name?: string | null
          id?: string | null
          is_active?: boolean | null
          job_title?: string | null
          unit_id?: string | null
        }
        Update: {
          avatar_bg?: string | null
          avatar_initials?: string | null
          full_name?: string | null
          id?: string | null
          is_active?: boolean | null
          job_title?: string | null
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      jenjara_cancel_draft: {
        Args: { p_reason: string; p_submission_id: string }
        Returns: undefined
      }
      jenjara_create_delegation: {
        Args: {
          p_delegate_id: string
          p_reason: string
          p_role: string
          p_unit_id: string
          p_valid_from: string
          p_valid_until: string
        }
        Returns: string
      }
      jenjara_create_draft: {
        Args: {
          p_amount: number
          p_description: string
          p_submission_type: string
          p_title: string
        }
        Returns: string
      }
      jenjara_create_rule_change_request: {
        Args: {
          p_change_reason: string
          p_effective_from: string
          p_payload: Json
          p_proposed_version: number
          p_target_rule_code: string
        }
        Returns: string
      }
      jenjara_decide_break_glass: {
        Args: {
          p_decision: string
          p_duration_minutes?: number
          p_note?: string
          p_session_id: string
        }
        Returns: undefined
      }
      jenjara_decide_rule_change_request: {
        Args: {
          p_decision: string
          p_decision_note?: string
          p_request_id: string
        }
        Returns: Json
      }
      jenjara_decide_submission: {
        Args: { p_approval_id: string; p_decision: string; p_note?: string }
        Returns: Json
      }
      jenjara_end_break_glass: {
        Args: { p_reason: string; p_session_id: string }
        Returns: undefined
      }
      jenjara_process_break_glass_lifecycle: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      jenjara_register_attachment: {
        Args: {
          p_file_name: string
          p_mime_type: string
          p_size_bytes: number
          p_storage_path: string
          p_submission_id: string
        }
        Returns: string
      }
      jenjara_request_break_glass: {
        Args: {
          p_reason: string
          p_scope: string
          p_target_submission_id?: string
          p_ticket_ref: string
        }
        Returns: string
      }
      jenjara_resolve_escalation: {
        Args: {
          p_escalation_id: string
          p_override_approver_id: string
          p_resolution_note: string
        }
        Returns: Json
      }
      jenjara_review_break_glass: {
        Args: { p_note: string; p_result: string; p_session_id: string }
        Returns: undefined
      }
      jenjara_revoke_delegation: {
        Args: { p_delegation_id: string; p_reason: string }
        Returns: undefined
      }
      jenjara_submit_submission: {
        Args: { p_submission_id: string }
        Returns: Json
      }
      jenjara_update_draft: {
        Args: {
          p_amount: number
          p_description: string
          p_submission_id: string
          p_submission_type: string
          p_title: string
        }
        Returns: string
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

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
