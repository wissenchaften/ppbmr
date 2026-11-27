export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      admin_audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          details: Json;
          id: string;
          target_id: string;
          target_type: string;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          details?: Json;
          id?: string;
          target_id: string;
          target_type: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          details?: Json;
          id?: string;
          target_id?: string;
          target_type?: string;
        };
        Relationships: [];
      };
      analytics_events: {
        Row: {
          article_id: string | null;
          created_at: string;
          event_type: string;
          id: string;
          workshop_id: string | null;
        };
        Insert: {
          article_id?: string | null;
          created_at?: string;
          event_type: string;
          id?: string;
          workshop_id?: string | null;
        };
        Update: {
          article_id?: string | null;
          created_at?: string;
          event_type?: string;
          id?: string;
          workshop_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "analytics_events_article_id_fkey";
            columns: ["article_id"];
            isOneToOne: false;
            referencedRelation: "articles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "analytics_events_workshop_id_fkey";
            columns: ["workshop_id"];
            isOneToOne: false;
            referencedRelation: "workshops";
            referencedColumns: ["id"];
          },
        ];
      };
      article_categories: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          slug: string;
          sort_order: number;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          slug: string;
          sort_order?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          slug?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      articles: {
        Row: {
          admin_note: string | null;
          author_id: string;
          category_id: string | null;
          content: string;
          cover_url: string | null;
          created_at: string;
          id: string;
          published_at: string | null;
          status: Database["public"]["Enums"]["article_status"];
          tags: string[];
          title: string;
          visibility: Database["public"]["Enums"]["article_visibility"];
          workshop_id: string;
        };
        Insert: {
          admin_note?: string | null;
          author_id: string;
          category_id?: string | null;
          content: string;
          cover_url?: string | null;
          created_at?: string;
          id?: string;
          published_at?: string | null;
          status?: Database["public"]["Enums"]["article_status"];
          tags?: string[];
          title: string;
          visibility?: Database["public"]["Enums"]["article_visibility"];
          workshop_id: string;
        };
        Update: {
          admin_note?: string | null;
          author_id?: string;
          category_id?: string | null;
          content?: string;
          cover_url?: string | null;
          created_at?: string;
          id?: string;
          published_at?: string | null;
          status?: Database["public"]["Enums"]["article_status"];
          tags?: string[];
          title?: string;
          visibility?: Database["public"]["Enums"]["article_visibility"];
          workshop_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "articles_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "article_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "articles_workshop_id_fkey";
            columns: ["workshop_id"];
            isOneToOne: false;
            referencedRelation: "workshops";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string | null;
          full_name: string | null;
          id: string;
        };
        Insert: {
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
      workshops: {
        Row: {
          address: string;
          area: string;
          benefits: string[];
          created_at: string;
          description: string | null;
          facebook: string | null;
          hours: string | null;
          id: string;
          instagram: string | null;
          is_active: boolean;
          lat: number;
          lng: number;
          logo_url: string | null;
          maps_url: string | null;
          name: string;
          organization_profile: string | null;
          owner_id: string | null;
          phone: string | null;
          profile_article: string | null;
          promo_text: string | null;
          promo_title: string | null;
          services: string[];
          slug: string;
          sort_order: number | null;
          tiktok: string | null;
          website: string | null;
          whatsapp: string | null;
          youtube: string | null;
        };
        Insert: {
          address: string;
          area?: string;
          benefits?: string[];
          created_at?: string;
          description?: string | null;
          facebook?: string | null;
          hours?: string | null;
          id?: string;
          instagram?: string | null;
          is_active?: boolean;
          lat: number;
          lng: number;
          logo_url?: string | null;
          maps_url?: string | null;
          name: string;
          organization_profile?: string | null;
          owner_id?: string | null;
          phone?: string | null;
          profile_article?: string | null;
          promo_text?: string | null;
          promo_title?: string | null;
          services?: string[];
          slug: string;
          sort_order?: number | null;
          tiktok?: string | null;
          website?: string | null;
          whatsapp?: string | null;
          youtube?: string | null;
        };
        Update: {
          address?: string;
          area?: string;
          benefits?: string[];
          created_at?: string;
          description?: string | null;
          facebook?: string | null;
          hours?: string | null;
          id?: string;
          instagram?: string | null;
          is_active?: boolean;
          lat?: number;
          lng?: number;
          logo_url?: string | null;
          maps_url?: string | null;
          name?: string;
          organization_profile?: string | null;
          owner_id?: string | null;
          phone?: string | null;
          profile_article?: string | null;
          promo_text?: string | null;
          promo_title?: string | null;
          services?: string[];
          slug?: string;
          sort_order?: number | null;
          tiktok?: string | null;
          website?: string | null;
          whatsapp?: string | null;
          youtube?: string | null;
        };
        Relationships: [];
      };
      site_settings: {
        Row: {
          key: string;
          updated_at: string;
          value: string;
        };
        Insert: {
          key: string;
          updated_at?: string;
          value: string;
        };
        Update: {
          key?: string;
          updated_at?: string;
          value?: string;
        };
        Relationships: [];
      };
      workshop_applications: {
        Row: {
          address: string;
          admin_note: string | null;
          applicant_id: string;
          area: string;
          created_at: string;
          created_workshop_id: string | null;
          id: string;
          lat: number | null;
          lng: number | null;
          maps_url: string | null;
          notes: string | null;
          phone: string | null;
          status: string;
          workshop_name: string;
        };
        Insert: {
          address: string;
          admin_note?: string | null;
          applicant_id: string;
          area?: string;
          created_at?: string;
          created_workshop_id?: string | null;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          maps_url?: string | null;
          notes?: string | null;
          phone?: string | null;
          status?: string;
          workshop_name: string;
        };
        Update: {
          address?: string;
          admin_note?: string | null;
          applicant_id?: string;
          area?: string;
          created_at?: string;
          created_workshop_id?: string | null;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          maps_url?: string | null;
          notes?: string | null;
          phone?: string | null;
          status?: string;
          workshop_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workshop_applications_created_workshop_id_fkey";
            columns: ["created_workshop_id"];
            isOneToOne: false;
            referencedRelation: "workshops";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      approve_workshop_application: {
        Args: {
          _application_id: string;
          _lat?: number | null;
          _lng?: number | null;
        };
        Returns: string;
      };
      assign_workshop_owner: {
        Args: { _email: string; _workshop_id: string };
        Returns: undefined;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      is_member: { Args: { _user_id: string }; Returns: boolean };
      set_admin_role: {
        Args: { _grant: boolean; _target_user_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      app_role: "admin" | "member";
      article_status: "draft" | "pending" | "published" | "rejected";
      article_visibility: "public" | "members";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "member"],
      article_status: ["draft", "pending", "published", "rejected"],
      article_visibility: ["public", "members"],
    },
  },
} as const;
