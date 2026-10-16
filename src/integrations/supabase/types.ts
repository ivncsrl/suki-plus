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
      expenses: {
        Row: {
          amount: number
          created_at: string
          date: string
          description: string | null
          destination: string | null
          id: string
          receipt_number: string | null
          type: string
          user_id: string
        }
        Insert: {
          amount?: number
          created_at?: string
          date?: string
          description?: string | null
          destination?: string | null
          id?: string
          receipt_number?: string | null
          type?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          description?: string | null
          destination?: string | null
          id?: string
          receipt_number?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      gcash_settings: {
        Row: {
          created_at: string
          updated_at: string
          user_id: string
          wallet_balance: number
        }
        Insert: {
          created_at?: string
          updated_at?: string
          user_id: string
          wallet_balance?: number
        }
        Update: {
          created_at?: string
          updated_at?: string
          user_id?: string
          wallet_balance?: number
        }
        Relationships: []
      }
      gcash_transactions: {
        Row: {
          amount: number
          created_at: string
          customer_name: string | null
          fee: number
          id: string
          notes: string | null
          reference_number: string | null
          transaction_date: string
          type: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          customer_name?: string | null
          fee?: number
          id?: string
          notes?: string | null
          reference_number?: string | null
          transaction_date: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          customer_name?: string | null
          fee?: number
          id?: string
          notes?: string | null
          reference_number?: string | null
          transaction_date?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      notes: {
        Row: {
          content: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      product_history: {
        Row: {
          change_type: string
          created_at: string
          id: string
          new_buying_price: number | null
          new_selling_price: number | null
          new_stock: number | null
          old_buying_price: number | null
          old_selling_price: number | null
          old_stock: number | null
          product_id: string
          user_id: string
        }
        Insert: {
          change_type: string
          created_at?: string
          id?: string
          new_buying_price?: number | null
          new_selling_price?: number | null
          new_stock?: number | null
          old_buying_price?: number | null
          old_selling_price?: number | null
          old_stock?: number | null
          product_id: string
          user_id: string
        }
        Update: {
          change_type?: string
          created_at?: string
          id?: string
          new_buying_price?: number | null
          new_selling_price?: number | null
          new_stock?: number | null
          old_buying_price?: number | null
          old_selling_price?: number | null
          old_stock?: number | null
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_history_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          buying_price: number
          created_at: string
          id: string
          image_url: string | null
          name: string
          product_id: string
          selling_price: number
          stock: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          buying_price?: number
          created_at?: string
          id?: string
          image_url?: string | null
          name: string
          product_id: string
          selling_price?: number
          stock?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          buying_price?: number
          created_at?: string
          id?: string
          image_url?: string | null
          name?: string
          product_id?: string
          selling_price?: number
          stock?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          brand: string | null
          buying_price: number
          category: string | null
          created_at: string
          deleted_at: string | null
          id: string
          image_url: string | null
          name: string
          package_type: string | null
          price_updated_at: string | null
          selling_price: number
          size_value: string | null
          stock: number | null
          stock_updated_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          brand?: string | null
          buying_price?: number
          category?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          image_url?: string | null
          name: string
          package_type?: string | null
          price_updated_at?: string | null
          selling_price?: number
          size_value?: string | null
          stock?: number | null
          stock_updated_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          brand?: string | null
          buying_price?: number
          category?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          image_url?: string | null
          name?: string
          package_type?: string | null
          price_updated_at?: string | null
          selling_price?: number
          size_value?: string | null
          stock?: number | null
          stock_updated_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          owner_name: string | null
          store_name: string
          track_inventory: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          owner_name?: string | null
          store_name?: string
          track_inventory?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_name?: string | null
          store_name?: string
          track_inventory?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      transaction_items: {
        Row: {
          cost: number
          id: string
          price: number
          product_name: string
          quantity: number
          transaction_id: string
          variant_id: string | null
          variant_name: string | null
        }
        Insert: {
          cost: number
          id?: string
          price: number
          product_name: string
          quantity: number
          transaction_id: string
          variant_id?: string | null
          variant_name?: string | null
        }
        Update: {
          cost?: number
          id?: string
          price?: number
          product_name?: string
          quantity?: number
          transaction_id?: string
          variant_id?: string | null
          variant_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transaction_items_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          created_at: string
          id: string
          paid: number
          profit: number
          total: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          paid?: number
          profit?: number
          total?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          paid?: number
          profit?: number
          total?: number
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ensure_gcash_settings: { Args: { p_user: string }; Returns: undefined }
      gcash_wallet_delta: {
        Args: { p_amount: number; p_type: string }
        Returns: number
      }
      get_best_sellers: {
        Args: never
        Returns: {
          name: string
          quantity: number
          revenue: number
        }[]
      }
      process_pos_sale: {
        Args: { p_items: Json; p_paid: number }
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
