// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { action, campaign_id, session_id, display_settings, is_paused } = body;

    if (!campaign_id || !action) {
      return new Response(JSON.stringify({ error: "Missing campaign_id or action" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get campaign & org
    const { data: campaign, error: campErr } = await supabaseAdmin
      .from("campaigns")
      .select("id, org_id, is_paused, leaderboard_epoch, display_settings")
      .eq("id", campaign_id)
      .single();

    if (campErr || !campaign) {
      return new Response(JSON.stringify({ error: "Campaign not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify staff role
    const { data: hasRole, error: roleErr } = await supabaseAdmin.rpc("has_role", {
      _org_id: campaign.org_id,
      _roles: ["owner", "admin", "editor", "operator"],
    });

    if (roleErr || !hasRole) {
      return new Response(JSON.stringify({ error: "Forbidden: Insufficient role" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let resultData = {};

    switch (action) {
      case "pause_toggle": {
        const nextPaused = typeof is_paused === "boolean" ? is_paused : !campaign.is_paused;
        const { error: updateErr } = await supabaseAdmin
          .from("campaigns")
          .update({ is_paused: nextPaused })
          .eq("id", campaign_id);

        if (updateErr) throw new Error(updateErr.message);
        resultData = { is_paused: nextPaused };
        break;
      }
      case "hide_score": {
        if (!session_id) {
          return new Response(JSON.stringify({ error: "Missing session_id for hide_score" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const { data: sessionData, error: sessFetchErr } = await supabaseAdmin
          .from("play_sessions")
          .select("hidden")
          .eq("id", session_id)
          .single();

        if (sessFetchErr || !sessionData) {
          return new Response(JSON.stringify({ error: "Session not found" }), {
            status: 404,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        const nextHidden = !sessionData.hidden;
        const { error: hideErr } = await supabaseAdmin
          .from("play_sessions")
          .update({
            hidden: nextHidden,
            hidden_by: user.id,
            hidden_at: nextHidden ? new Date().toISOString() : null,
          })
          .eq("id", session_id);

        if (hideErr) throw new Error(hideErr.message);
        resultData = { session_id, hidden: nextHidden };
        break;
      }
      case "reset_epoch": {
        const nextEpoch = (campaign.leaderboard_epoch || 1) + 1;
        const { error: epochErr } = await supabaseAdmin
          .from("campaigns")
          .update({ leaderboard_epoch: nextEpoch })
          .eq("id", campaign_id);

        if (epochErr) throw new Error(epochErr.message);
        resultData = { leaderboard_epoch: nextEpoch };
        break;
      }
      case "update_settings": {
        if (!display_settings || typeof display_settings !== "object") {
          return new Response(JSON.stringify({ error: "Invalid display_settings object" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        const mergedSettings = { ...campaign.display_settings, ...display_settings };
        const { error: setErr } = await supabaseAdmin
          .from("campaigns")
          .update({ display_settings: mergedSettings })
          .eq("id", campaign_id);

        if (setErr) throw new Error(setErr.message);
        resultData = { display_settings: mergedSettings };
        break;
      }
      default:
        return new Response(JSON.stringify({ error: `Unknown action: ${action}` }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }

    return new Response(
      JSON.stringify({ success: true, action, ...resultData }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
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
