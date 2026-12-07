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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      active_calls: {
        Row: {
          agent_id: string | null
          created_at: string
          direction: string
          id: string
          lead_id: string | null
          phone_number: string | null
          retell_call_id: string
          started_at: string
          status: string
          user_id: string
        }
        Insert: {
          agent_id?: string | null
          created_at?: string
          direction?: string
          id?: string
          lead_id?: string | null
          phone_number?: string | null
          retell_call_id: string
          started_at?: string
          status?: string
          user_id: string
        }
        Update: {
          agent_id?: string | null
          created_at?: string
          direction?: string
          id?: string
          lead_id?: string | null
          phone_number?: string | null
          retell_call_id?: string
          started_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "active_calls_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      agencies: {
        Row: {
          created_at: string
          custom_domain: string | null
          deleted_at: string | null
          favicon_url: string | null
          id: string
          logo_url: string | null
          name: string
          owner_user_id: string
          primary_color: string | null
          retell_api_key_encrypted: string | null
          secondary_color: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          stripe_subscription_status: string | null
          subdomain: string | null
          support_email: string | null
        }
        Insert: {
          created_at?: string
          custom_domain?: string | null
          deleted_at?: string | null
          favicon_url?: string | null
          id?: string
          logo_url?: string | null
          name: string
          owner_user_id: string
          primary_color?: string | null
          retell_api_key_encrypted?: string | null
          secondary_color?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          stripe_subscription_status?: string | null
          subdomain?: string | null
          support_email?: string | null
        }
        Update: {
          created_at?: string
          custom_domain?: string | null
          deleted_at?: string | null
          favicon_url?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          owner_user_id?: string
          primary_color?: string | null
          retell_api_key_encrypted?: string | null
          secondary_color?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          stripe_subscription_status?: string | null
          subdomain?: string | null
          support_email?: string | null
        }
        Relationships: []
      }
      admin_audit_trail: {
        Row: {
          action: string
          actor_id: string
          actor_role: string
          created_at: string
          id: string
          metadata: Json | null
          reason: string
          target_id: string
          target_type: string
        }
        Insert: {
          action: string
          actor_id: string
          actor_role: string
          created_at?: string
          id?: string
          metadata?: Json | null
          reason: string
          target_id: string
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string
          actor_role?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          reason?: string
          target_id?: string
          target_type?: string
        }
        Relationships: []
      }
      agent_status: {
        Row: {
          id: string
          last_seen_at: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          id?: string
          last_seen_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          last_seen_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          ip_address: string | null
          level: string | null
          target: string | null
          user_id: string | null
          user_name: string | null
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          ip_address?: string | null
          level?: string | null
          target?: string | null
          user_id?: string | null
          user_name?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          level?: string | null
          target?: string | null
          user_id?: string | null
          user_name?: string | null
        }
        Relationships: []
      }
      availability_schedules: {
        Row: {
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          is_available: boolean
          start_time: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day_of_week: number
          end_time?: string
          id?: string
          is_available?: boolean
          start_time?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          is_available?: boolean
          start_time?: string
          user_id?: string
        }
        Relationships: []
      }
      calendar_events: {
        Row: {
          booked_by_lead_id: string | null
          booking_source: string | null
          booking_token: string | null
          created_at: string
          end_time: string | null
          event_type: string | null
          id: string
          is_booking: boolean | null
          lead_id: string | null
          notes: string | null
          start_time: string
          sub_account_id: string | null
          title: string
          user_id: string
        }
        Insert: {
          booked_by_lead_id?: string | null
          booking_source?: string | null
          booking_token?: string | null
          created_at?: string
          end_time?: string | null
          event_type?: string | null
          id?: string
          is_booking?: boolean | null
          lead_id?: string | null
          notes?: string | null
          start_time: string
          sub_account_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          booked_by_lead_id?: string | null
          booking_source?: string | null
          booking_token?: string | null
          created_at?: string
          end_time?: string | null
          event_type?: string | null
          id?: string
          is_booking?: boolean | null
          lead_id?: string | null
          notes?: string | null
          start_time?: string
          sub_account_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_booked_by_lead_id_fkey"
            columns: ["booked_by_lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      call_scripts: {
        Row: {
          created_at: string
          created_by: string | null
          escalation_rules: Json | null
          greeting: string
          id: string
          industry: string | null
          intent: Database["public"]["Enums"]["call_intent"]
          is_active: boolean
          name: string
          objection_responses: Json | null
          qualification_questions: Json | null
          system_prompt: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          escalation_rules?: Json | null
          greeting?: string
          id?: string
          industry?: string | null
          intent: Database["public"]["Enums"]["call_intent"]
          is_active?: boolean
          name: string
          objection_responses?: Json | null
          qualification_questions?: Json | null
          system_prompt?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          escalation_rules?: Json | null
          greeting?: string
          id?: string
          industry?: string | null
          intent?: Database["public"]["Enums"]["call_intent"]
          is_active?: boolean
          name?: string
          objection_responses?: Json | null
          qualification_questions?: Json | null
          system_prompt?: string
          updated_at?: string
        }
        Relationships: []
      }
      calls: {
        Row: {
          agent_id: string | null
          agent_name: string | null
          agent_version: number | null
          answered_by_machine: boolean | null
          batch_call_id: string | null
          call_quality_score: number | null
          call_status: string | null
          call_successful: boolean | null
          channel_type: string | null
          cost: number | null
          created_at: string
          detected_intent: string | null
          direction: string
          disposition: string | null
          duration_seconds: number | null
          e2e_latency_ms: number | null
          end_reason: string | null
          from_number: string | null
          id: string
          intent_confidence: number | null
          is_read: boolean
          lead_id: string
          public_log_url: string | null
          recording_url: string | null
          retell_call_id: string | null
          script_id: string | null
          scrubbed_recording_url: string | null
          sentiment_score: number | null
          session_outcome: string | null
          sub_account_id: string | null
          to_number: string | null
          transcript: string | null
          user_sentiment: string | null
        }
        Insert: {
          agent_id?: string | null
          agent_name?: string | null
          agent_version?: number | null
          answered_by_machine?: boolean | null
          batch_call_id?: string | null
          call_quality_score?: number | null
          call_status?: string | null
          call_successful?: boolean | null
          channel_type?: string | null
          cost?: number | null
          created_at?: string
          detected_intent?: string | null
          direction?: string
          disposition?: string | null
          duration_seconds?: number | null
          e2e_latency_ms?: number | null
          end_reason?: string | null
          from_number?: string | null
          id?: string
          intent_confidence?: number | null
          is_read?: boolean
          lead_id: string
          public_log_url?: string | null
          recording_url?: string | null
          retell_call_id?: string | null
          script_id?: string | null
          scrubbed_recording_url?: string | null
          sentiment_score?: number | null
          session_outcome?: string | null
          sub_account_id?: string | null
          to_number?: string | null
          transcript?: string | null
          user_sentiment?: string | null
        }
        Update: {
          agent_id?: string | null
          agent_name?: string | null
          agent_version?: number | null
          answered_by_machine?: boolean | null
          batch_call_id?: string | null
          call_quality_score?: number | null
          call_status?: string | null
          call_successful?: boolean | null
          channel_type?: string | null
          cost?: number | null
          created_at?: string
          detected_intent?: string | null
          direction?: string
          disposition?: string | null
          duration_seconds?: number | null
          e2e_latency_ms?: number | null
          end_reason?: string | null
          from_number?: string | null
          id?: string
          intent_confidence?: number | null
          is_read?: boolean
          lead_id?: string
          public_log_url?: string | null
          recording_url?: string | null
          retell_call_id?: string | null
          script_id?: string | null
          scrubbed_recording_url?: string | null
          sentiment_score?: number | null
          session_outcome?: string | null
          sub_account_id?: string | null
          to_number?: string | null
          transcript?: string | null
          user_sentiment?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calls_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calls_script_id_fkey"
            columns: ["script_id"]
            isOneToOne: false
            referencedRelation: "call_scripts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calls_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_leads: {
        Row: {
          called: boolean | null
          campaign_id: string
          converted: boolean | null
          created_at: string
          id: string
          lead_id: string
        }
        Insert: {
          called?: boolean | null
          campaign_id: string
          converted?: boolean | null
          created_at?: string
          id?: string
          lead_id: string
        }
        Update: {
          called?: boolean | null
          campaign_id?: string
          converted?: boolean | null
          created_at?: string
          id?: string
          lead_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_leads_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          agency_id: string | null
          agent_id: string | null
          created_at: string
          daily_call_limit: number | null
          id: string
          list_id: string | null
          name: string
          schedule_days: string[] | null
          schedule_end_time: string | null
          schedule_start_time: string | null
          script_id: string | null
          status: string
          sub_account_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          agency_id?: string | null
          agent_id?: string | null
          created_at?: string
          daily_call_limit?: number | null
          id?: string
          list_id?: string | null
          name: string
          schedule_days?: string[] | null
          schedule_end_time?: string | null
          schedule_start_time?: string | null
          script_id?: string | null
          status?: string
          sub_account_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          agency_id?: string | null
          agent_id?: string | null
          created_at?: string
          daily_call_limit?: number | null
          id?: string
          list_id?: string | null
          name?: string
          schedule_days?: string[] | null
          schedule_end_time?: string | null
          schedule_start_time?: string | null
          script_id?: string | null
          status?: string
          sub_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "contact_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_script_id_fkey"
            columns: ["script_id"]
            isOneToOne: false
            referencedRelation: "call_scripts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_lists: {
        Row: {
          created_at: string
          id: string
          name: string
          status: string | null
          sub_account_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          status?: string | null
          sub_account_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          status?: string | null
          sub_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_lists_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      dnc_numbers: {
        Row: {
          added_by: string | null
          created_at: string
          id: string
          name: string | null
          phone: string
          reason: string | null
          sub_account_id: string | null
          user_id: string
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          id?: string
          name?: string | null
          phone: string
          reason?: string | null
          sub_account_id?: string | null
          user_id: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          id?: string
          name?: string | null
          phone?: string
          reason?: string | null
          sub_account_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dnc_numbers_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      email_templates: {
        Row: {
          body: string | null
          category: string | null
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          open_rate: number | null
          sends_count: number | null
          sub_account_id: string | null
          subject: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body?: string | null
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          open_rate?: number | null
          sends_count?: number | null
          sub_account_id?: string | null
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string | null
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          open_rate?: number | null
          sends_count?: number | null
          sub_account_id?: string | null
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_templates_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      filter_presets: {
        Row: {
          created_at: string
          filters: Json
          id: string
          name: string
          sub_account_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          filters?: Json
          id?: string
          name: string
          sub_account_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          filters?: Json
          id?: string
          name?: string
          sub_account_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "filter_presets_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      google_calendar_tokens: {
        Row: {
          access_token: string
          calendar_id: string
          created_at: string
          id: string
          refresh_token: string
          token_expiry: string
          updated_at: string
          user_id: string
        }
        Insert: {
          access_token: string
          calendar_id?: string
          created_at?: string
          id?: string
          refresh_token: string
          token_expiry: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          calendar_id?: string
          created_at?: string
          id?: string
          refresh_token?: string
          token_expiry?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      lead_tags: {
        Row: {
          created_at: string
          id: string
          lead_id: string
          tag_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          lead_id: string
          tag_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lead_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_tags_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          address: string | null
          ai_score: number | null
          ai_summary: string | null
          assigned_to: string | null
          city: string | null
          company_name: string | null
          company_state: string | null
          company_type: string | null
          consent: boolean | null
          created_at: string
          direct_phone_2: string | null
          email: string | null
          first_name: string
          follow_up: string | null
          id: string
          interested: string | null
          last_name: string | null
          linkedin_url: string | null
          note: string | null
          phone: string
          reached: string | null
          reason: string | null
          source: string
          state: string | null
          status: string
          sub_account_id: string | null
          time_preference: string | null
          title: string | null
          updated_at: string
          user_id: string
          website: string | null
          zip: string | null
        }
        Insert: {
          address?: string | null
          ai_score?: number | null
          ai_summary?: string | null
          assigned_to?: string | null
          city?: string | null
          company_name?: string | null
          company_state?: string | null
          company_type?: string | null
          consent?: boolean | null
          created_at?: string
          direct_phone_2?: string | null
          email?: string | null
          first_name: string
          follow_up?: string | null
          id?: string
          interested?: string | null
          last_name?: string | null
          linkedin_url?: string | null
          note?: string | null
          phone: string
          reached?: string | null
          reason?: string | null
          source?: string
          state?: string | null
          status?: string
          sub_account_id?: string | null
          time_preference?: string | null
          title?: string | null
          updated_at?: string
          user_id: string
          website?: string | null
          zip?: string | null
        }
        Update: {
          address?: string | null
          ai_score?: number | null
          ai_summary?: string | null
          assigned_to?: string | null
          city?: string | null
          company_name?: string | null
          company_state?: string | null
          company_type?: string | null
          consent?: boolean | null
          created_at?: string
          direct_phone_2?: string | null
          email?: string | null
          first_name?: string
          follow_up?: string | null
          id?: string
          interested?: string | null
          last_name?: string | null
          linkedin_url?: string | null
          note?: string | null
          phone?: string
          reached?: string | null
          reason?: string | null
          source?: string
          state?: string | null
          status?: string
          sub_account_id?: string | null
          time_preference?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string
          website?: string | null
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      list_custom_fields: {
        Row: {
          created_at: string | null
          field_name: string
          field_order: number | null
          id: string
          list_id: string
        }
        Insert: {
          created_at?: string | null
          field_name: string
          field_order?: number | null
          id?: string
          list_id: string
        }
        Update: {
          created_at?: string | null
          field_name?: string
          field_order?: number | null
          id?: string
          list_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "list_custom_fields_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "contact_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      list_member_custom_values: {
        Row: {
          field_id: string
          id: string
          list_member_id: string
          value: string | null
        }
        Insert: {
          field_id: string
          id?: string
          list_member_id: string
          value?: string | null
        }
        Update: {
          field_id?: string
          id?: string
          list_member_id?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "list_member_custom_values_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "list_custom_fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "list_member_custom_values_list_member_id_fkey"
            columns: ["list_member_id"]
            isOneToOne: false
            referencedRelation: "list_members"
            referencedColumns: ["id"]
          },
        ]
      }
      list_members: {
        Row: {
          created_at: string
          id: string
          lead_id: string
          list_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          lead_id: string
          list_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lead_id?: string
          list_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "list_members_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "list_members_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "contact_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          created_at: string
          email_call_summary: boolean
          email_new_lead: boolean
          email_weekly_report: boolean
          id: string
          push_inbound_call: boolean
          push_task_reminder: boolean
          sms_missed_call: boolean
          sms_new_booking: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email_call_summary?: boolean
          email_new_lead?: boolean
          email_weekly_report?: boolean
          id?: string
          push_inbound_call?: boolean
          push_task_reminder?: boolean
          sms_missed_call?: boolean
          sms_new_booking?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email_call_summary?: boolean
          email_new_lead?: boolean
          email_weekly_report?: boolean
          id?: string
          push_inbound_call?: boolean
          push_task_reminder?: boolean
          sms_missed_call?: boolean
          sms_new_booking?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          read: boolean
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read?: boolean
          title: string
          type?: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          onboarding_completed: boolean
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          onboarding_completed?: boolean
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          onboarding_completed?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      rate_limit_log: {
        Row: {
          created_at: string
          function_name: string
          id: string
          ip_address: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          function_name: string
          id?: string
          ip_address?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          function_name?: string
          id?: string
          ip_address?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      reminders: {
        Row: {
          created_at: string
          id: string
          is_completed: boolean
          lead_id: string | null
          remind_at: string
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_completed?: boolean
          lead_id?: string | null
          remind_at: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_completed?: boolean
          lead_id?: string | null
          remind_at?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminders_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      retell_agents: {
        Row: {
          agent_id: string
          created_at: string
          description: string | null
          id: string
          is_default: boolean | null
          language: string | null
          name: string
          updated_at: string
          user_id: string
          voice: string | null
        }
        Insert: {
          agent_id: string
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean | null
          language?: string | null
          name: string
          updated_at?: string
          user_id: string
          voice?: string | null
        }
        Update: {
          agent_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean | null
          language?: string | null
          name?: string
          updated_at?: string
          user_id?: string
          voice?: string | null
        }
        Relationships: []
      }
      ring_group_members: {
        Row: {
          created_at: string
          id: string
          member_user_id: string
          priority: number
          ring_group_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          member_user_id: string
          priority?: number
          ring_group_id: string
        }
        Update: {
          created_at?: string
          id?: string
          member_user_id?: string
          priority?: number
          ring_group_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ring_group_members_ring_group_id_fkey"
            columns: ["ring_group_id"]
            isOneToOne: false
            referencedRelation: "ring_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      ring_groups: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          strategy: string
          sub_account_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          strategy?: string
          sub_account_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          strategy?: string
          sub_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ring_groups_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_messages: {
        Row: {
          body: string
          created_at: string
          direction: string
          id: string
          lead_id: string | null
          status: string | null
          sub_account_id: string | null
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          direction?: string
          id?: string
          lead_id?: string | null
          status?: string | null
          sub_account_id?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          direction?: string
          id?: string
          lead_id?: string | null
          status?: string | null
          sub_account_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_messages_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_messages_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_sequence_enrollments: {
        Row: {
          completed_at: string | null
          current_step: number | null
          enrolled_at: string
          id: string
          lead_id: string
          next_send_at: string | null
          sequence_id: string
          status: string | null
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          current_step?: number | null
          enrolled_at?: string
          id?: string
          lead_id: string
          next_send_at?: string | null
          sequence_id: string
          status?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          current_step?: number | null
          enrolled_at?: string
          id?: string
          lead_id?: string
          next_send_at?: string | null
          sequence_id?: string
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_sequence_enrollments_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_sequence_enrollments_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "sms_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_sequence_steps: {
        Row: {
          created_at: string
          delay_minutes: number
          id: string
          message_body: string
          sequence_id: string
          step_order: number
          template_id: string | null
        }
        Insert: {
          created_at?: string
          delay_minutes?: number
          id?: string
          message_body: string
          sequence_id: string
          step_order?: number
          template_id?: string | null
        }
        Update: {
          created_at?: string
          delay_minutes?: number
          id?: string
          message_body?: string
          sequence_id?: string
          step_order?: number
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_sequence_steps_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "sms_sequences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_sequence_steps_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "sms_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_sequences: {
        Row: {
          completed_count: number | null
          created_at: string
          description: string | null
          enrolled_count: number | null
          id: string
          is_active: boolean | null
          name: string
          sub_account_id: string | null
          trigger_event: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_count?: number | null
          created_at?: string
          description?: string | null
          enrolled_count?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          sub_account_id?: string | null
          trigger_event?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_count?: number | null
          created_at?: string
          description?: string | null
          enrolled_count?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          sub_account_id?: string | null
          trigger_event?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_sequences_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_templates: {
        Row: {
          body: string
          category: string | null
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          sub_account_id: string | null
          updated_at: string
          user_id: string
          uses_count: number | null
        }
        Insert: {
          body: string
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          sub_account_id?: string | null
          updated_at?: string
          user_id: string
          uses_count?: number | null
        }
        Update: {
          body?: string
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          sub_account_id?: string | null
          updated_at?: string
          user_id?: string
          uses_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_templates_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      sub_account_members: {
        Row: {
          created_at: string
          id: string
          role: string
          sub_account_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: string
          sub_account_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          sub_account_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sub_account_members_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      sub_accounts: {
        Row: {
          agency_id: string
          created_at: string
          deleted_at: string | null
          id: string
          name: string
          settings: Json | null
          status: string
        }
        Insert: {
          agency_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          name: string
          settings?: Json | null
          status?: string
        }
        Update: {
          agency_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          name?: string
          settings?: Json | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sub_accounts_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
        ]
      }
      tags: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          sub_account_id: string | null
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          sub_account_id?: string | null
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          sub_account_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tags_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      team_invitations: {
        Row: {
          agency_id: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          role: string
          status: string
          sub_account_id: string | null
          token: string
          token_hash: string | null
        }
        Insert: {
          agency_id?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          role?: string
          status?: string
          sub_account_id?: string | null
          token?: string
          token_hash?: string | null
        }
        Update: {
          agency_id?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          role?: string
          status?: string
          sub_account_id?: string | null
          token?: string
          token_hash?: string | null
        }
        Relationships: []
      }
      trigger_logs: {
        Row: {
          event_data: Json | null
          executed_at: string
          id: string
          result: string | null
          success: boolean
          trigger_id: string
        }
        Insert: {
          event_data?: Json | null
          executed_at?: string
          id?: string
          result?: string | null
          success?: boolean
          trigger_id: string
        }
        Update: {
          event_data?: Json | null
          executed_at?: string
          id?: string
          result?: string | null
          success?: boolean
          trigger_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trigger_logs_trigger_id_fkey"
            columns: ["trigger_id"]
            isOneToOne: false
            referencedRelation: "triggers"
            referencedColumns: ["id"]
          },
        ]
      }
      triggers: {
        Row: {
          action: string
          created_at: string
          event: string
          fires_count: number | null
          id: string
          is_active: boolean | null
          last_fired_at: string | null
          name: string
          sub_account_id: string | null
          user_id: string
        }
        Insert: {
          action: string
          created_at?: string
          event: string
          fires_count?: number | null
          id?: string
          is_active?: boolean | null
          last_fired_at?: string | null
          name: string
          sub_account_id?: string | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          event?: string
          fires_count?: number | null
          id?: string
          is_active?: boolean | null
          last_fired_at?: string | null
          name?: string
          sub_account_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "triggers_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      voicemail_templates: {
        Row: {
          created_at: string
          duration_seconds: number | null
          id: string
          is_active: boolean | null
          name: string
          recording_url: string | null
          sub_account_id: string | null
          user_id: string
          uses_count: number | null
        }
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          recording_url?: string | null
          sub_account_id?: string | null
          user_id: string
          uses_count?: number | null
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          recording_url?: string | null
          sub_account_id?: string | null
          user_id?: string
          uses_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "voicemail_templates_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      warm_transfer_numbers: {
        Row: {
          agent_id: string
          created_at: string
          id: string
          is_default: boolean | null
          label: string
          phone_number: string
          updated_at: string
          user_id: string
        }
        Insert: {
          agent_id: string
          created_at?: string
          id?: string
          is_default?: boolean | null
          label: string
          phone_number: string
          updated_at?: string
          user_id: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          id?: string
          is_default?: boolean | null
          label?: string
          phone_number?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      webhook_configs: {
        Row: {
          created_at: string
          events: string[]
          id: string
          is_active: boolean
          last_triggered_at: string | null
          name: string
          secret: string | null
          updated_at: string
          url: string
          user_id: string
        }
        Insert: {
          created_at?: string
          events?: string[]
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          name: string
          secret?: string | null
          updated_at?: string
          url: string
          user_id: string
        }
        Update: {
          created_at?: string
          events?: string[]
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          name?: string
          secret?: string | null
          updated_at?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      workflow_steps: {
        Row: {
          action_type: string
          config: Json
          created_at: string
          id: string
          step_order: number
          step_type: string
          workflow_id: string
        }
        Insert: {
          action_type: string
          config?: Json
          created_at?: string
          id?: string
          step_order?: number
          step_type?: string
          workflow_id: string
        }
        Update: {
          action_type?: string
          config?: Json
          created_at?: string
          id?: string
          step_order?: number
          step_type?: string
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_steps_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      workflows: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          runs_count: number | null
          steps: number | null
          sub_account_id: string | null
          success_rate: number | null
          trigger_event: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          runs_count?: number | null
          steps?: number | null
          sub_account_id?: string | null
          success_rate?: number | null
          trigger_event?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          runs_count?: number | null
          steps?: number | null
          sub_account_id?: string | null
          success_rate?: number | null
          trigger_event?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflows_sub_account_id_fkey"
            columns: ["sub_account_id"]
            isOneToOne: false
            referencedRelation: "sub_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_secure_invitation: {
        Args: {
          p_agency_id: string | null
          p_email: string
          p_inviter_id: string
          p_role: string
          p_sub_account_id: string | null
          p_token_hash: string
        }
        Returns: string
      }
      decrypt_agency_retell_key: {
        Args: { agency_uuid: string; secret_phrase?: string }
        Returns: string | null
      }
      encrypt_agency_retell_key: {
        Args: { agency_uuid: string; raw_key: string; secret_phrase?: string }
        Returns: boolean
      }
      get_user_sub_account_ids: {
        Args: { _user_id: string }
        Returns: string[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_workflow_runs: {
        Args: { wf_id: string }
        Returns: undefined
      }
      is_agency_owner: {
        Args: { _agency_id: string; _user_id: string }
        Returns: boolean
      }
      is_lead_owner: { Args: { _lead_id: string }; Returns: boolean }
      is_sub_account_member: {
        Args: { _sub_account_id: string; _user_id: string }
        Returns: boolean
      }
      is_super_admin: {
        Args: { _user_id: string }
        Returns: boolean
      }
      redeem_secure_invitation: {
        Args: { p_token_hash: string; p_user_id: string }
        Returns: Json
      }
      revoke_secure_invitation: {
        Args: { p_invite_id: string; p_revoker_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user" | "super_admin" | "agency_owner" | "operator"
      call_intent:
        | "sales_inquiry"
        | "support"
        | "billing"
        | "existing_customer"
        | "wrong_number"
        | "emergency"
        | "general_inquiry"
        | "unknown"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user", "super_admin", "agency_owner", "operator"],
      call_intent: [
        "sales_inquiry",
        "support",
        "billing",
        "existing_customer",
        "wrong_number",
        "emergency",
        "general_inquiry",
        "unknown",
      ],
    },
  },
} as const
