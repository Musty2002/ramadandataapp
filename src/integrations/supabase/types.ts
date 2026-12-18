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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      airtime_plans: {
        Row: {
          created_at: string
          discount_percent: number
          id: string
          is_active: boolean
          max_amount: number
          min_amount: number
          network: string
          provider: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_percent?: number
          id?: string
          is_active?: boolean
          max_amount?: number
          min_amount?: number
          network: string
          provider: string
        }
        Update: {
          created_at?: string
          discount_percent?: number
          id?: string
          is_active?: boolean
          max_amount?: number
          min_amount?: number
          network?: string
          provider?: string
        }
        Relationships: []
      }
      api_providers: {
        Row: {
          base_url: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          priority: number
        }
        ComputedFields: never
        Insert: {
          base_url: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          priority?: number
        }
        Update: {
          base_url?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          priority?: number
        }
        Relationships: []
      }
      app_config: {
        Row: {
          created_at: string
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          created_at?: string
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      cable_bouquets: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          plan_id: number
          price: number
          provider_code: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          plan_id: number
          price: number
          provider_code: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          plan_id?: number
          price?: number
          provider_code?: string
        }
        Relationships: []
      }
      cable_providers: {
        Row: {
          code: string
          created_at: string
          discount_percent: number
          id: string
          is_active: boolean
          name: string
          service_id: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          discount_percent?: number
          id?: string
          is_active?: boolean
          name: string
          service_id: number
        }
        Update: {
          code?: string
          created_at?: string
          discount_percent?: number
          id?: string
          is_active?: boolean
          name?: string
          service_id?: number
        }
        Relationships: []
      }
      data_plans: {
        Row: {
          api_price: number
          category: string
          created_at: string
          data_amount: string | null
          display_name: string
          id: string
          is_active: boolean
          name: string
          network: string
          plan_id: number | null
          product_id: string | null
          provider: string
          selling_price: number
          service_id: number | null
          updated_at: string
          validity: string | null
        }
        ComputedFields: never
        Insert: {
          api_price: number
          category?: string
          created_at?: string
          data_amount?: string | null
          display_name: string
          id?: string
          is_active?: boolean
          name: string
          network: string
          plan_id?: number | null
          product_id?: string | null
          provider: string
          selling_price: number
          service_id?: number | null
          updated_at?: string
          validity?: string | null
        }
        Update: {
          api_price?: number
          category?: string
          created_at?: string
          data_amount?: string | null
          display_name?: string
          id?: string
          is_active?: boolean
          name?: string
          network?: string
          plan_id?: number | null
          product_id?: string | null
          provider?: string
          selling_price?: number
          service_id?: number | null
          updated_at?: string
          validity?: string | null
        }
        Relationships: []
      }
      electricity_providers: {
        Row: {
          code: string
          created_at: string
          discount_percent: number
          id: string
          is_active: boolean
          name: string
          service_id: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          discount_percent?: number
          id?: string
          is_active?: boolean
          name: string
          service_id: number
        }
        Update: {
          code?: string
          created_at?: string
          discount_percent?: number
          id?: string
          is_active?: boolean
          name?: string
          service_id?: number
        }
        Relationships: []
      }
      exam_pins: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          price: number
          service_id: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          price: number
          service_id: number
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          price?: number
          service_id?: number
        }
        Relationships: []
      }
      notification_logs: {
        Row: {
          body: string
          data: Json | null
          failure_count: number
          id: string
          sent_at: string
          sent_by: string | null
          sent_count: number
          success_count: number
          target_type: string
          target_user_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          data?: Json | null
          failure_count?: number
          id?: string
          sent_at?: string
          sent_by?: string | null
          sent_count?: number
          success_count?: number
          target_type?: string
          target_user_id?: string | null
          title: string
        }
        Update: {
          body?: string
          data?: Json | null
          failure_count?: number
          id?: string
          sent_at?: string
          sent_by?: string | null
          sent_count?: number
          success_count?: number
          target_type?: string
          target_user_id?: string | null
          title?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      password_reset_otps: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          otp_code: string
          purpose: string
          used: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          expires_at: string
          id?: string
          otp_code: string
          purpose?: string
          used?: boolean | null
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          otp_code?: string
          purpose?: string
          used?: boolean | null
        }
        Relationships: []
      }
      payment_webhook_events: {
        Row: {
          amount: number | null
          created_at: string
          detail: string | null
          id: string
          outcome: string
          payload: Json | null
          provider: string
          reference: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          detail?: string | null
          id?: string
          outcome: string
          payload?: Json | null
          provider: string
          reference?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string
          detail?: string | null
          id?: string
          outcome?: string
          payload?: Json | null
          provider?: string
          reference?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      plan_price_history: {
        Row: {
          created_at: string
          display_name: string
          id: string
          margin: number
          network: string
          new_api_price: number
          old_api_price: number
          plan_id: string
          provider: string
          selling_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          id?: string
          margin: number
          network: string
          new_api_price: number
          old_api_price: number
          plan_id: string
          provider: string
          selling_price: number
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          margin?: number
          network?: string
          new_api_price?: number
          old_api_price?: number
          plan_id?: string
          provider?: string
          selling_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "plan_price_history_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "data_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      popup_announcements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          image_url: string | null
          is_active: boolean
          message: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          message?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          message?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_number: string
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          is_blocked: boolean
          paga_account_bank: string | null
          paga_account_name: string | null
          paga_account_number: string | null
          paga_account_reference: string | null
          phone: string
          referral_code: string
          referred_by: string | null
          updated_at: string
          user_id: string
          virtual_account_bank: string | null
          virtual_account_name: string | null
          virtual_account_number: string | null
          virtual_account_reference: string | null
        }
        ComputedFields: never
        Insert: {
          account_number: string
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          is_blocked?: boolean
          paga_account_bank?: string | null
          paga_account_name?: string | null
          paga_account_number?: string | null
          paga_account_reference?: string | null
          phone: string
          referral_code: string
          referred_by?: string | null
          updated_at?: string
          user_id: string
          virtual_account_bank?: string | null
          virtual_account_name?: string | null
          virtual_account_number?: string | null
          virtual_account_reference?: string | null
        }
        Update: {
          account_number?: string
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          is_blocked?: boolean
          paga_account_bank?: string | null
          paga_account_name?: string | null
          paga_account_number?: string | null
          paga_account_reference?: string | null
          phone?: string
          referral_code?: string
          referred_by?: string | null
          updated_at?: string
          user_id?: string
          virtual_account_bank?: string | null
          virtual_account_name?: string | null
          virtual_account_number?: string | null
          virtual_account_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string | null
          created_at: string
          device_info: Json | null
          endpoint: string
          id: string
          p256dh: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          auth?: string | null
          created_at?: string
          device_info?: Json | null
          endpoint: string
          id?: string
          p256dh?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          auth?: string | null
          created_at?: string
          device_info?: Json | null
          endpoint?: string
          id?: string
          p256dh?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      referral_settings: {
        Row: {
          cashback_per_gb: number
          id: string
          is_enabled: boolean
          min_funding_amount: number
          referrer_bonus: number
          requires_approval: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cashback_per_gb?: number
          id?: string
          is_enabled?: boolean
          min_funding_amount?: number
          referrer_bonus?: number
          requires_approval?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cashback_per_gb?: number
          id?: string
          is_enabled?: boolean
          min_funding_amount?: number
          referrer_bonus?: number
          requires_approval?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      referrals: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          bonus_paid_at: string | null
          created_at: string
          funding_amount: number | null
          funding_triggered_at: string | null
          id: string
          referee_bonus: number | null
          referee_id: string
          referrer_bonus: number | null
          referrer_id: string
          status: Database["public"]["Enums"]["referral_status"]
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          bonus_paid_at?: string | null
          created_at?: string
          funding_amount?: number | null
          funding_triggered_at?: string | null
          id?: string
          referee_bonus?: number | null
          referee_id: string
          referrer_bonus?: number | null
          referrer_id: string
          status?: Database["public"]["Enums"]["referral_status"]
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          bonus_paid_at?: string | null
          created_at?: string
          funding_amount?: number | null
          funding_triggered_at?: string | null
          id?: string
          referee_bonus?: number | null
          referee_id?: string
          referrer_bonus?: number | null
          referrer_id?: string
          status?: Database["public"]["Enums"]["referral_status"]
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referee_id_fkey"
            columns: ["referee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          category: Database["public"]["Enums"]["transaction_category"]
          created_at: string
          description: string
          id: string
          metadata: Json | null
          reference: string | null
          status: Database["public"]["Enums"]["transaction_status"]
          type: Database["public"]["Enums"]["transaction_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: Database["public"]["Enums"]["transaction_category"]
          created_at?: string
          description: string
          id?: string
          metadata?: Json | null
          reference?: string | null
          status?: Database["public"]["Enums"]["transaction_status"]
          type: Database["public"]["Enums"]["transaction_type"]
          user_id: string
        }
        Update: {
          amount?: number
          category?: Database["public"]["Enums"]["transaction_category"]
          created_at?: string
          description?: string
          id?: string
          metadata?: Json | null
          reference?: string | null
          status?: Database["public"]["Enums"]["transaction_status"]
          type?: Database["public"]["Enums"]["transaction_type"]
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verification_prices: {
        Row: {
          api_price: number
          id_type: string
          is_active: boolean
          selling_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_price: number
          id_type: string
          is_active?: boolean
          selling_price: number
          updated_at?: string
        }
        Update: {
          api_price?: number
          id_type?: string
          is_active?: boolean
          selling_price?: number
          updated_at?: string
        }
        Relationships: []
      }
      wallets: {
        Row: {
          balance: number
          cashback_balance: number
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          cashback_balance?: number
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          cashback_balance?: number
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      credit_data_cashback: {
        Args: { p_transaction_id: string }
        Returns: number
      }
      credit_wallet_deposit: {
        Args: {
          p_amount: number
          p_description: string
          p_metadata: Json
          p_reference: string
          p_user_id: string
        }
        Returns: number
      }
      deduct_wallet_balance: {
        Args: { p_amount: number; p_user_id: string }
        Returns: number
      }
      generate_account_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_referral_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      redeem_cashback: { Args: Record<PropertyKey, never>; Returns: number }
    }
    Enums: {
      app_role: "admin" | "user"
      referral_status: "pending" | "completed" | "bonus_paid"
      transaction_category:
        | "deposit"
        | "airtime"
        | "data"
        | "electricity"
        | "tv"
        | "transfer"
        | "referral_bonus"
        | "cable"
        | "exam"
        | "verification"
        | "cashback"
      transaction_status: "pending" | "completed" | "failed"
      transaction_type: "credit" | "debit"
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
    Enums: {
      app_role: ["admin", "user"],
      referral_status: ["pending", "completed", "bonus_paid"],
      transaction_category: [
        "deposit",
        "airtime",
        "data",
        "electricity",
        "tv",
        "transfer",
        "referral_bonus",
        "cable",
        "exam",
        "verification",
        "cashback",
      ],
      transaction_status: ["pending", "completed", "failed"],
      transaction_type: ["credit", "debit"],
    },
  },
} as const
