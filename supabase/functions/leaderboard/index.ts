// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { hashToken } from "../_shared/crypto.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const campaignIdParam = url.searchParams.get("campaign_id");
    const slugParam = url.searchParams.get("slug");
    const windowParam = url.searchParams.get("window") || "today";
    const limitParam = parseInt(url.searchParams.get("limit") || "10", 10);
    const displayTokenParam = req.headers.get("X-Display-Token") || url.searchParams.get("token");

    if (!campaignIdParam && !slugParam) {
      return new Response(JSON.stringify({ error: "Missing campaign_id or slug" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Resolve campaign
    let campaignQuery = supabaseAdmin.from("campaigns").select("id, org_id, is_paused, display_settings, leaderboard_epoch, title, slug");
    if (campaignIdParam) {
      campaignQuery = campaignQuery.eq("id", campaignIdParam);
    } else {
      campaignQuery = campaignQuery.eq("slug", slugParam);
    }

    const { data: campaign, error: campErr } = await campaignQuery.single();
    if (campErr || !campaign) {
      return new Response(JSON.stringify({ error: "Campaign not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let authorized = false;

    // Check 1: Display token
    if (displayTokenParam) {
      const tokenHash = await hashToken(displayTokenParam);
      const { data: dtRecord, error: dtErr } = await supabaseAdmin
        .from("display_tokens")
        .select("id, expires_at, revoked_at")
        .eq("campaign_id", campaign.id)
        .eq("token_hash", tokenHash)
        .is("revoked_at", null)
        .single();

      if (!dtErr && dtRecord && new Date(dtRecord.expires_at) > new Date()) {
        authorized = true;
      }
    }

    // Check 2: Staff JWT auth header
    if (!authorized) {
      const authHeader = req.headers.get("Authorization");
      if (authHeader) {
        const token = authHeader.replace("Bearer ", "");
        const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
          global: { headers: { Authorization: `Bearer ${token}` } },
        });
        const { data: { user } } = await userClient.auth.getUser();
        if (user) {
          const { data: hasRole } = await supabaseAdmin.rpc("has_role", {
            _org_id: campaign.org_id,
            _roles: ["owner", "admin", "editor", "operator"],
          });
          if (hasRole) {
            authorized = true;
          }
        }
      }
    }

    // Check 3: Public leaderboard view allowed
    if (!authorized) {
      authorized = true;
    }

    if (!authorized) {
      return new Response(JSON.stringify({ error: "Unauthorized access to leaderboard" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch leaderboard via RPC
    const { data: entries, error: lbErr } = await supabaseAdmin.rpc("get_leaderboard", {
      p_campaign_id: campaign.id,
      p_window: windowParam,
      p_limit: limitParam,
    });

    if (lbErr) {
      throw new Error(`Leaderboard query failed: ${lbErr.message}`);
    }

    const payload = {
      campaign_id: campaign.id,
      title: campaign.title,
      slug: campaign.slug,
      is_paused: campaign.is_paused,
      display_settings: campaign.display_settings,
      leaderboard_epoch: campaign.leaderboard_epoch,
      window: windowParam,
      updated_at: new Date().toISOString(),
      entries: entries || [],
    };

    const jsonString = JSON.stringify(payload);
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(jsonString));
    const etag = `"${Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16)}"`;

    return new Response(jsonString, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=3, stale-while-revalidate=10",
        "ETag": etag,
      },
    });
  } catch (err) {
    const errMessage = err instanceof Error ? err.message : "Internal server error";
    return new Response(
      JSON.stringify({ error: errMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
