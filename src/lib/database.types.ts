// KEEP IN SYNC WITH SQL AND EDGE FUNCTIONS

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type MemberRole = 'owner' | 'admin' | 'editor' | 'operator' | 'viewer';
export type CampaignStatus = 'draft' | 'published' | 'archived';
export type PlaySessionStatus = 'issued' | 'submitted' | 'rejected' | 'expired';

export type Database = {
  public: {
    Tables: {
      spike_check: {
        Row: {
          id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      organisations: {
        Row: {
          id: string;
          created_at: string;
          name: string;
          slug: string;
          plan_key: string;
          status: string;
        };
        Insert: {
          id?: string;
          created_at?: string;
          name: string;
          slug: string;
          plan_key?: string;
          status?: string;
        };
        Update: {
          id?: string;
          created_at?: string;
          name?: string;
          slug?: string;
          plan_key?: string;
          status?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          created_at: string;
          display_name: string | null;
        };
        Insert: {
          id: string;
          created_at?: string;
          display_name?: string | null;
        };
        Update: {
          id?: string;
          created_at?: string;
          display_name?: string | null;
        };
        Relationships: [];
      };
      memberships: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          user_id: string;
          role: MemberRole;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          user_id: string;
          role: MemberRole;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          user_id?: string;
          role?: MemberRole;
        };
        Relationships: [
          {
            foreignKeyName: 'memberships_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
        ];
      };
      clients: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          name: string;
          brand_json: Json;
          archived_at: string | null;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          name: string;
          brand_json?: Json;
          archived_at?: string | null;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          name?: string;
          brand_json?: Json;
          archived_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'clients_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
        ];
      };
      campaigns: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          client_id: string;
          name: string;
          slug: string;
          status: CampaignStatus;
          current_version_id: string | null;
          draft_json: Json;
          last_exported_at: string | null;
          is_paused: boolean;
          display_settings: Json;
          leaderboard_epoch: number;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          client_id: string;
          name: string;
          slug: string;
          status?: CampaignStatus;
          current_version_id?: string | null;
          draft_json?: Json;
          last_exported_at?: string | null;
          is_paused?: boolean;
          display_settings?: Json;
          leaderboard_epoch?: number;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          client_id?: string;
          name?: string;
          slug?: string;
          status?: CampaignStatus;
          current_version_id?: string | null;
          draft_json?: Json;
          last_exported_at?: string | null;
          is_paused?: boolean;
          display_settings?: Json;
          leaderboard_epoch?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'campaigns_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'campaigns_client_id_fkey';
            columns: ['client_id'];
            isOneToOne: false;
            referencedRelation: 'clients';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'campaigns_current_version_fk';
            columns: ['current_version_id'];
            isOneToOne: false;
            referencedRelation: 'campaign_versions';
            referencedColumns: ['id'];
          },
        ];
      };
      campaign_versions: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          campaign_id: string;
          version_no: number;
          config_json: Json;
          published_at: string;
          published_by: string | null;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          campaign_id: string;
          version_no: number;
          config_json: Json;
          published_at?: string;
          published_by?: string | null;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          campaign_id?: string;
          version_no?: number;
          config_json?: Json;
          published_at?: string;
          published_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'campaign_versions_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'campaign_versions_campaign_id_fkey';
            columns: ['campaign_id'];
            isOneToOne: false;
            referencedRelation: 'campaigns';
            referencedColumns: ['id'];
          },
        ];
      };
      play_sessions: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          campaign_id: string;
          version_id: string;
          seed: string;
          token_hash: string;
          status: PlaySessionStatus;
          expires_at: string;
          submitted_at: string | null;
          input_log: Json | null;
          score: number | null;
          issued_at: string;
          device_hash: string | null;
          ip_hash: string | null;
          reject_reason: string | null;
          nickname: string;
          hidden: boolean;
          hidden_by: string | null;
          hidden_at: string | null;
          leaderboard_epoch: number;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          campaign_id: string;
          version_id: string;
          seed: string;
          token_hash: string;
          status?: PlaySessionStatus;
          expires_at: string;
          submitted_at?: string | null;
          input_log?: Json | null;
          score?: number | null;
          issued_at?: string;
          device_hash?: string | null;
          ip_hash?: string | null;
          reject_reason?: string | null;
          nickname?: string;
          hidden?: boolean;
          hidden_by?: string | null;
          hidden_at?: string | null;
          leaderboard_epoch?: number;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          campaign_id?: string;
          version_id?: string;
          seed?: string;
          token_hash?: string;
          status?: PlaySessionStatus;
          expires_at?: string;
          submitted_at?: string | null;
          input_log?: Json | null;
          score?: number | null;
          issued_at?: string;
          device_hash?: string | null;
          ip_hash?: string | null;
          reject_reason?: string | null;
          nickname?: string;
          hidden?: boolean;
          hidden_by?: string | null;
          hidden_at?: string | null;
          leaderboard_epoch?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'play_sessions_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'play_sessions_campaign_id_fkey';
            columns: ['campaign_id'];
            isOneToOne: false;
            referencedRelation: 'campaigns';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'play_sessions_version_id_fkey';
            columns: ['version_id'];
            isOneToOne: false;
            referencedRelation: 'campaign_versions';
            referencedColumns: ['id'];
          },
        ];
      };
      display_tokens: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          campaign_id: string;
          token_hash: string;
          created_by: string | null;
          expires_at: string;
          revoked_at: string | null;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          campaign_id: string;
          token_hash: string;
          created_by?: string | null;
          expires_at?: string;
          revoked_at?: string | null;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          campaign_id?: string;
          token_hash?: string;
          created_by?: string | null;
          expires_at?: string;
          revoked_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'display_tokens_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'display_tokens_campaign_id_fkey';
            columns: ['campaign_id'];
            isOneToOne: false;
            referencedRelation: 'campaigns';
            referencedColumns: ['id'];
          },
        ];
      };
      consents: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          campaign_id: string;
          notice_version: string;
          purposes: string[];
          given_at: string;
          withdrawn_at: string | null;
          text_snapshot: string;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          campaign_id: string;
          notice_version: string;
          purposes?: string[];
          given_at: string;
          withdrawn_at?: string | null;
          text_snapshot: string;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          campaign_id?: string;
          notice_version?: string;
          purposes?: string[];
          given_at?: string;
          withdrawn_at?: string | null;
          text_snapshot?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'consents_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'consents_campaign_id_fkey';
            columns: ['campaign_id'];
            isOneToOne: false;
            referencedRelation: 'campaigns';
            referencedColumns: ['id'];
          },
        ];
      };
      leads: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          campaign_id: string;
          session_id: string;
          consent_id: string;
          fields_json: Json;
          delete_after: string;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          campaign_id: string;
          session_id: string;
          consent_id: string;
          fields_json?: Json;
          delete_after: string;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          campaign_id?: string;
          session_id?: string;
          consent_id?: string;
          fields_json?: Json;
          delete_after?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'leads_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'leads_campaign_id_fkey';
            columns: ['campaign_id'];
            isOneToOne: false;
            referencedRelation: 'campaigns';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'leads_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'play_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'leads_consent_id_fkey';
            columns: ['consent_id'];
            isOneToOne: false;
            referencedRelation: 'consents';
            referencedColumns: ['id'];
          },
        ];
      };
      entitlements: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          plan_key: string;
          plays_included: number;
          plays_used: number;
          clients_included: number;
          campaigns_included: number;
          valid_from: string;
          valid_to: string;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          plan_key: string;
          plays_included: number;
          plays_used?: number;
          clients_included: number;
          campaigns_included: number;
          valid_from: string;
          valid_to: string;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          plan_key?: string;
          plays_included?: number;
          plays_used?: number;
          clients_included?: number;
          campaigns_included?: number;
          valid_from?: string;
          valid_to?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'entitlements_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
        ];
      };
      payment_events: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          provider: string;
          provider_ref: string;
          amount_minor: number;
          currency: string;
          status: string;
          raw: Json;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          provider: string;
          provider_ref: string;
          amount_minor: number;
          currency: string;
          status: string;
          raw?: Json;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          provider?: string;
          provider_ref?: string;
          amount_minor?: number;
          currency?: string;
          status?: string;
          raw?: Json;
        };
        Relationships: [
          {
            foreignKeyName: 'payment_events_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
        ];
      };
      audit_log: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          actor_id: string | null;
          action: string;
          target_table: string;
          target_id: string | null;
          metadata: Json;
          ip: string | null;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          actor_id?: string | null;
          action: string;
          target_table: string;
          target_id?: string | null;
          metadata?: Json;
          ip?: string | null;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          actor_id?: string | null;
          action?: string;
          target_table?: string;
          target_id?: string | null;
          metadata?: Json;
          ip?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'audit_log_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
        ];
      };
      invites: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          email: string;
          role: MemberRole;
          token_hash: string;
          invited_by: string | null;
          expires_at: string;
          used_at: string | null;
          revoked_at: string | null;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          email: string;
          role: MemberRole;
          token_hash: string;
          invited_by?: string | null;
          expires_at?: string;
          used_at?: string | null;
          revoked_at?: string | null;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          email?: string;
          role?: MemberRole;
          token_hash?: string;
          invited_by?: string | null;
          expires_at?: string;
          used_at?: string | null;
          revoked_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'invites_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
        ];
      };
      preview_tokens: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          campaign_id: string;
          token_hash: string;
          created_by: string | null;
          expires_at: string;
          revoked_at: string | null;
        };
        Insert: {
          id?: string;
          created_at?: string;
          org_id: string;
          campaign_id: string;
          token_hash: string;
          created_by?: string | null;
          expires_at?: string;
          revoked_at?: string | null;
        };
        Update: {
          id?: string;
          created_at?: string;
          org_id?: string;
          campaign_id?: string;
          token_hash?: string;
          created_by?: string | null;
          expires_at?: string;
          revoked_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'preview_tokens_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'preview_tokens_campaign_id_fkey';
            columns: ['campaign_id'];
            isOneToOne: false;
            referencedRelation: 'campaigns';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      staff_play_sessions: {
        Row: {
          id: string;
          created_at: string;
          org_id: string;
          campaign_id: string;
          version_id: string;
          status: PlaySessionStatus;
          expires_at: string;
          submitted_at: string | null;
          score: number | null;
          issued_at: string;
          reject_reason: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'play_sessions_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organisations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'play_sessions_campaign_id_fkey';
            columns: ['campaign_id'];
            isOneToOne: false;
            referencedRelation: 'campaigns';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'play_sessions_version_id_fkey';
            columns: ['version_id'];
            isOneToOne: false;
            referencedRelation: 'campaign_versions';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Functions: {
      has_role: {
        Args: {
          p_org: string;
          p_roles: string[];
        };
        Returns: boolean;
      };
      is_org_slug_available: {
        Args: {
          p_slug: string;
        };
        Returns: boolean;
      };
      purge_expired_leads: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      publish_campaign_tx: {
        Args: {
          p_org_id: string;
          p_campaign_id: string;
          p_actor_id: string;
          p_config_json: Json;
          p_rollback_from_version_id?: string | null;
        };
        Returns: Json;
      };
      increment_plays: {
        Args: {
          p_org: string;
        };
        Returns: boolean;
      };
      submit_play_session_tx: {
        Args: {
          p_session_id: string;
          p_status: 'submitted' | 'rejected';
          p_input_log: Json;
          p_score: number | null;
          p_reject_reason?: string | null;
        };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type PublicTables = Database['public']['Tables'];
export type PublicViews = Database['public']['Views'];

export type TableRow<T extends keyof PublicTables> = PublicTables[T]['Row'];
export type TableInsert<T extends keyof PublicTables> =
  PublicTables[T]['Insert'];
export type TableUpdate<T extends keyof PublicTables> =
  PublicTables[T]['Update'];
export type ViewRow<T extends keyof PublicViews> = PublicViews[T]['Row'];
