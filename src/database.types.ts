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
      assets: {
        Row: {
          brand: string | null
          category: string
          created_at: string
          household_id: string
          id: string
          location_id: string | null
          model: string | null
          name: string
          notes: string | null
          purchase_date: string | null
          purchase_price: number | null
          serial_number: string | null
          specs: NonNullable<Json>
          status: string
          warranty_expiry: string | null
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          category: string
          created_at?: string
          household_id: string
          id?: string
          location_id?: string | null
          model?: string | null
          name: string
          notes?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          serial_number?: string | null
          specs?: NonNullable<Json>
          status?: string
          warranty_expiry?: string | null
        }
        Update: {
          brand?: string | null
          category?: string
          created_at?: string
          household_id?: string
          id?: string
          location_id?: string | null
          model?: string | null
          name?: string
          notes?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          serial_number?: string | null
          specs?: NonNullable<Json>
          status?: string
          warranty_expiry?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assets_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_household_id_location_id_fkey"
            columns: ["household_id", "location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["household_id", "id"]
          },
        ]
      }
      attachments: {
        Row: {
          asset_id: string
          file_path: string
          file_type: string
          household_id: string
          id: string
          label: string
          maintenance_log_id: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          file_path: string
          file_type: string
          household_id: string
          id?: string
          label: string
          maintenance_log_id?: string | null
        }
        Update: {
          asset_id?: string
          file_path?: string
          file_type?: string
          household_id?: string
          id?: string
          label?: string
          maintenance_log_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attachments_household_id_asset_id_fkey"
            columns: ["household_id", "asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["household_id", "id"]
          },
          {
            foreignKeyName: "attachments_household_id_asset_id_maintenance_log_id_fkey"
            columns: ["household_id", "asset_id", "maintenance_log_id"]
            isOneToOne: false
            referencedRelation: "maintenance_logs"
            referencedColumns: ["household_id", "asset_id", "id"]
          },
        ]
      }
      device_tokens: {
        Row: {
          expo_push_token: string
          id: string
          platform: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expo_push_token: string
          id?: string
          platform: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          expo_push_token?: string
          id?: string
          platform?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      household_members: {
        Row: {
          household_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          household_id: string
          role?: string
          user_id: string
        }
        Update: {
          household_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_members_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      locations: {
        Row: {
          household_id: string
          id: string
          name: string
          notes: string | null
          parent_id: string | null
        }
        ComputedFields: never
        Insert: {
          household_id: string
          id?: string
          name: string
          notes?: string | null
          parent_id?: string | null
        }
        Update: {
          household_id?: string
          id?: string
          name?: string
          notes?: string | null
          parent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "locations_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "locations_household_id_parent_id_fkey"
            columns: ["household_id", "parent_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["household_id", "id"]
          },
        ]
      }
      maintenance_logs: {
        Row: {
          asset_id: string
          cost: number | null
          created_at: string
          date: string
          household_id: string
          id: string
          next_due_date: string | null
          notes: string | null
          odometer_km: number | null
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          cost?: number | null
          created_at?: string
          date: string
          household_id: string
          id?: string
          next_due_date?: string | null
          notes?: string | null
          odometer_km?: number | null
          title: string
          type: string
        }
        Update: {
          asset_id?: string
          cost?: number | null
          created_at?: string
          date?: string
          household_id?: string
          id?: string
          next_due_date?: string | null
          notes?: string | null
          odometer_km?: number | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_logs_household_id_asset_id_fkey"
            columns: ["household_id", "asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["household_id", "id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          lead_days: number[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          lead_days?: number[]
          user_id?: string
        }
        Update: {
          lead_days?: number[]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bootstrap_household: { Args: Record<PropertyKey, never>; Returns: string }
      current_renewals: {
        Args: { p_from?: string; p_through: string }
        Returns: {
          asset_id: string
          due: string
          kind: string
          name: string
          title: string
        }[]
      }
      inventory_search: {
        Args: {
          p_category?: string
          p_location?: string
          p_page?: number
          p_sort?: string
          p_status?: string
          p_text?: string
        }
        Returns: {
          brand: string | null
          category: string
          created_at: string
          household_id: string
          id: string
          location_id: string | null
          model: string | null
          name: string
          notes: string | null
          purchase_date: string | null
          purchase_price: number | null
          serial_number: string | null
          specs: NonNullable<Json>
          status: string
          warranty_expiry: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "assets"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      inventory_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          asset_count: number
          purchase_total: number
        }[]
      }
      save_stow_asset: {
        Args: { p_id?: string; p_renewals?: Json; p_row: Json }
        Returns: string
      }
      stow_mcp: {
        Args: { p_bearer: string; p_payload: Json; p_tool: string }
        Returns: Json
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
