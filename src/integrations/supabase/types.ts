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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      ai_settings: {
        Row: {
          essay_model: string
          id: boolean
          mcq_model: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          essay_model?: string
          id?: boolean
          mcq_model?: string
          updated_at?: string
        }
        Update: {
          essay_model?: string
          id?: boolean
          mcq_model?: string
          updated_at?: string
        }
        Relationships: []
      }
      answer_browser_accounts: {
        Row: {
          browser_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          browser_id: string
          user_id: string
        }
        Update: {
          browser_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "answer_browser_accounts_browser_id_fkey"
            columns: ["browser_id"]
            isOneToOne: false
            referencedRelation: "answer_browsers"
            referencedColumns: ["id"]
          },
        ]
      }
      answer_browsers: {
        Row: {
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
        }
        Update: {
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      answer_credit_grants: {
        Row: {
          created_at: string
          credits: number | null
          expires_at: string | null
          id: string
          source: string
          starts_at: string
          subscription_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits?: number | null
          expires_at?: string | null
          id?: string
          source: string
          starts_at?: string
          subscription_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          credits?: number | null
          expires_at?: string | null
          id?: string
          source?: string
          starts_at?: string
          subscription_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "answer_credit_grants_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "member_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      answer_errors: {
        Row: {
          created_at: string
          detail: string
          extension_version: string
          id: string
          message: string
          page_host: string
          question: string
          source: string
          stage: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string
          extension_version?: string
          id?: string
          message: string
          page_host?: string
          question?: string
          source: string
          stage?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          detail?: string
          extension_version?: string
          id?: string
          message?: string
          page_host?: string
          question?: string
          source?: string
          stage?: string
          user_id?: string | null
        }
        Relationships: []
      }
      answer_requests: {
        Row: {
          answer: string | null
          answer_day: string
          browser_id: string | null
          completed: boolean
          confidence: string | null
          created_at: string
          credit_grant_id: string | null
          credit_source: string
          explanation: string | null
          id: string
          is_test: boolean
          provider: string | null
          question: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answer_day?: string
          browser_id?: string | null
          completed?: boolean
          confidence?: string | null
          created_at?: string
          credit_grant_id?: string | null
          credit_source?: string
          explanation?: string | null
          id?: string
          is_test?: boolean
          provider?: string | null
          question?: string | null
          user_id: string
        }
        Update: {
          answer?: string | null
          answer_day?: string
          browser_id?: string | null
          completed?: boolean
          confidence?: string | null
          created_at?: string
          credit_grant_id?: string | null
          credit_source?: string
          explanation?: string | null
          id?: string
          is_test?: boolean
          provider?: string | null
          question?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "answer_requests_browser_id_fkey"
            columns: ["browser_id"]
            isOneToOne: false
            referencedRelation: "answer_browsers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answer_requests_credit_grant_id_fkey"
            columns: ["credit_grant_id"]
            isOneToOne: false
            referencedRelation: "answer_credit_grants"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_plans: {
        Row: {
          annual_total: number
          created_at: string
          features: NonNullable<Json>
          id: string
          monthly: number
          monthly_credits: number | null
          name: string
          yearly_credits: number | null
        }
        ComputedFields: never
        Insert: {
          annual_total?: number
          created_at?: string
          features?: NonNullable<Json>
          id?: string
          monthly?: number
          monthly_credits?: number | null
          name: string
          yearly_credits?: number | null
        }
        Update: {
          annual_total?: number
          created_at?: string
          features?: NonNullable<Json>
          id?: string
          monthly?: number
          monthly_credits?: number | null
          name?: string
          yearly_credits?: number | null
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          read_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          read_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          read_at?: string | null
        }
        Relationships: []
      }
      extension_feedback: {
        Row: {
          created_at: string
          details: string
          email: string | null
          id: string
          name: string | null
          read_at: string | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string
          email?: string | null
          id?: string
          name?: string | null
          read_at?: string | null
          reason: string
        }
        Update: {
          created_at?: string
          details?: string
          email?: string | null
          id?: string
          name?: string | null
          read_at?: string | null
          reason?: string
        }
        Relationships: []
      }
      live_update_topics: {
        Row: {
          expires_at: string
          owner_id: string | null
          owner_key: string
          scope: string
          session_version: number | null
          topic: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          owner_id?: string | null
          owner_key: string
          scope: string
          session_version?: number | null
          topic: string
        }
        Update: {
          expires_at?: string
          owner_id?: string | null
          owner_key?: string
          scope?: string
          session_version?: number | null
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_update_topics_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "member_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      member_accounts: {
        Row: {
          created_at: string
          disabled: boolean
          display_name: string
          email: string
          google_subject: string | null
          id: string
          last_seen_at: string | null
          password_hash: string | null
          session_version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          disabled?: boolean
          display_name?: string
          email: string
          google_subject?: string | null
          id?: string
          last_seen_at?: string | null
          password_hash?: string | null
          session_version?: number
        }
        Update: {
          created_at?: string
          disabled?: boolean
          display_name?: string
          email?: string
          google_subject?: string | null
          id?: string
          last_seen_at?: string | null
          password_hash?: string | null
          session_version?: number
        }
        Relationships: []
      }
      member_password_resets: {
        Row: {
          expires_at: string
          member_id: string
          token_hash: string
          used: boolean
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          member_id: string
          token_hash: string
          used?: boolean
        }
        Update: {
          expires_at?: string
          member_id?: string
          token_hash?: string
          used?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "member_password_resets_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      member_referrals: {
        Row: {
          created_at: string
          grant_id: string | null
          referred_user_id: string
          referrer_id: string
          rewarded_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grant_id?: string | null
          referred_user_id: string
          referrer_id: string
          rewarded_at?: string | null
        }
        Update: {
          created_at?: string
          grant_id?: string | null
          referred_user_id?: string
          referrer_id?: string
          rewarded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_referrals_grant_id_fkey"
            columns: ["grant_id"]
            isOneToOne: false
            referencedRelation: "answer_credit_grants"
            referencedColumns: ["id"]
          },
        ]
      }
      member_roles: {
        Row: {
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role?: string
          user_id: string
        }
        Update: {
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "member_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      member_subscriptions: {
        Row: {
          ends_at: string
          expires_at: string
          id: string
          interval: string
          plan: string
          starts_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ends_at: string
          expires_at: string
          id?: string
          interval: string
          plan: string
          starts_at: string
          status?: string
          user_id: string
        }
        Update: {
          ends_at?: string
          expires_at?: string
          id?: string
          interval?: string
          plan?: string
          starts_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          ai_provider: string
          answer_box: boolean
          created_at: string
          cursor_moving: boolean
          display_name: string
          error_notify: boolean
          human_typing: boolean
          id: string
          referral_code: string
          theme: string
          typing_speed: number
        }
        ComputedFields: never
        Insert: {
          ai_provider?: string
          answer_box?: boolean
          created_at?: string
          cursor_moving?: boolean
          display_name?: string
          error_notify?: boolean
          human_typing?: boolean
          id: string
          referral_code?: string
          theme?: string
          typing_speed?: number
        }
        Update: {
          ai_provider?: string
          answer_box?: boolean
          created_at?: string
          cursor_moving?: boolean
          display_name?: string
          error_notify?: boolean
          human_typing?: boolean
          id?: string
          referral_code?: string
          theme?: string
          typing_speed?: number
        }
        Relationships: []
      }
      sign_in_attempts: {
        Row: {
          attempts: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          attempts: number
          key: string
          window_start?: string
        }
        Update: {
          attempts?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          admin_id: string | null
          attachment_name: string | null
          attachment_path: string | null
          attachment_size: number | null
          attachment_type: string | null
          body: string
          created_at: string
          from_admin: boolean
          id: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          body?: string
          created_at?: string
          from_admin?: boolean
          id?: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          admin_id?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          body?: string
          created_at?: string
          from_admin?: boolean
          id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "member_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "member_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      visitor_trial_requests: {
        Row: {
          completed: boolean
          created_at: string
          id: string
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          created_at?: string
          id?: string
          visitor_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          id?: string
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "visitor_trial_requests_visitor_id_fkey"
            columns: ["visitor_id"]
            isOneToOne: false
            referencedRelation: "visitor_trials"
            referencedColumns: ["id"]
          },
        ]
      }
      visitor_trials: {
        Row: {
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
        }
        Update: {
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      wallet_entries: {
        Row: {
          admin_id: string
          amount: number
          bank_name: string
          created_at: string
          direction: string
          id: string
          note: string
          occurred_at: string
          plan_id: string | null
          purchase_user_id: string | null
          sender_name: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          amount: number
          bank_name: string
          created_at?: string
          direction: string
          id?: string
          note?: string
          occurred_at?: string
          plan_id?: string | null
          purchase_user_id?: string | null
          sender_name: string
        }
        Update: {
          admin_id?: string
          amount?: number
          bank_name?: string
          created_at?: string
          direction?: string
          id?: string
          note?: string
          occurred_at?: string
          plan_id?: string | null
          purchase_user_id?: string | null
          sender_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_entries_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "member_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_entries_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_entries_purchase_user_id_fkey"
            columns: ["purchase_user_id"]
            isOneToOne: false
            referencedRelation: "member_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      acquire_live_topic: {
        Args: { p_owner?: string; p_scope: string; p_version?: number }
        Returns: Json
      }
      active_credit_balance: { Args: { p_user_id: string }; Returns: Json }
      admin_activity: {
        Args: { p_month: number; p_period: string; p_year: number }
        Returns: {
          label: string
          value: number
        }[]
      }
      admin_purchase_chart: {
        Args: { p_month: number; p_period: string; p_year: number }
        Returns: {
          label: string
          purchases: number
          value: number
        }[]
      }
      admin_support_threads: {
        Args: { p_page: number }
        Returns: {
          email: string
          last_at: string
          last_attachment: string
          last_body: string
          last_from_admin: boolean
          name: string
          total: number
          unread: number
          user_id: string
        }[]
      }
      admin_users: {
        Args: { p_page: number; p_premium: boolean }
        Returns: {
          email: string
          id: string
          last_seen_at: string
          name: string
          purchased: number
          remaining: number
          total: number
          unlimited: boolean
        }[]
      }
      admin_wallet_totals: { Args: Record<PropertyKey, never>; Returns: Json }
      answer_stats: { Args: { p_user_id: string }; Returns: Json }
      browser_answer_stats: {
        Args: { p_browser_id: string; p_user_id: string }
        Returns: Json
      }
      can_read_live_topic: { Args: { p_topic: string }; Returns: boolean }
      claim_member_referral: {
        Args: { p_code: string; p_user_id: string }
        Returns: boolean
      }
      complete_member_answer: {
        Args: {
          p_answer: string
          p_confidence: string
          p_explanation: string
          p_provider: string
          p_question: string
          p_request_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      consume_member_password_reset: {
        Args: { _hash: string; _token: string }
        Returns: string
      }
      finish_answer: {
        Args: { p_request_id: string; p_success: boolean; p_user_id: string }
        Returns: boolean
      }
      member_usage_chart: {
        Args: { p_end: string; p_start: string; p_user_id: string }
        Returns: {
          daily: number
          day: string
          referral: number
          subscription: number
          tests: number
          total: number
        }[]
      }
      register_answer_browser: {
        Args: { p_browser_id?: string; p_user_id: string }
        Returns: string
      }
      replace_member_password: {
        Args: { _hash: string; _id: string; _version: number }
        Returns: number
      }
      reserve_answer: { Args: { p_user_id: string }; Returns: string }
      reserve_browser_answer: {
        Args: { p_browser_id: string; p_user_id: string }
        Returns: string
      }
      reserve_member_answer: {
        Args: { p_browser_id: string; p_test: boolean; p_user_id: string }
        Returns: string
      }
      reserve_test_answer: {
        Args: { p_browser_id: string; p_user_id: string }
        Returns: string
      }
      reserve_visitor_test: { Args: { p_visitor_id: string }; Returns: string }
      take_sign_in_attempt: {
        Args: { _key: string; _limit: number; _window: string }
        Returns: boolean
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
