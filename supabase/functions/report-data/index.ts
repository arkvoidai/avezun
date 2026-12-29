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
    const campaignId = url.searchParams.get("campaign_id");
    const tokenParam = url.searchParams.get("token") || req.headers.get("X-Report-Token");

    if (!campaignId && !tokenParam) {
      return new Response(JSON.stringify({ error: "Missing campaign_id or token" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let resolvedCampaignId = campaignId;
    let authorized = false;

    // Validate report token if present
    if (tokenParam) {
      const tokenHash = await hashToken(tokenParam);
      const { data: linkRecord, error: linkErr } = await supabaseAdmin
        .from("report_links")
        .select("campaign_id, expires_at, revoked_at")
        .eq("token_hash", tokenHash)
        .is("revoked_at", null)
        .single();

      if (!linkErr && linkRecord && new Date(linkRecord.expires_at) > new Date()) {
        resolvedCampaignId = linkRecord.campaign_id;
        authorized = true;
      }
    }

    // Validate staff JWT if not authorized via token
    if (!authorized) {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader || !resolvedCampaignId) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const token = authHeader.replace("Bearer ", "");
      const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: { user } } = await userClient.auth.getUser();
      if (!user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Check campaign org membership viewer+
      const { data: campaign, error: campErr } = await supabaseAdmin
        .from("campaigns")
        .select("org_id")
        .eq("id", resolvedCampaignId)
        .single();

      if (campErr || !campaign) {
        return new Response(JSON.stringify({ error: "Campaign not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: hasRole } = await supabaseAdmin.rpc("has_role", {
        _org_id: campaign.org_id,
        _roles: ["owner", "admin", "editor", "operator", "viewer"],
      });

      if (hasRole) {
        authorized = true;
      }
    }

    if (!authorized || !resolvedCampaignId) {
      return new Response(JSON.stringify({ error: "Forbidden or invalid report link" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch campaign details & version config
    const { data: campaign, error: cErr } = await supabaseAdmin
      .from("campaigns")
      .select("id, name, slug, status, client_id, current_version_id, clients(name)")
      .eq("id", resolvedCampaignId)
      .single();

    if (cErr || !campaign) {
      return new Response(JSON.stringify({ error: "Campaign not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch play sessions for this campaign
    const { data: sessions, error: sErr } = await supabaseAdmin
      .from("play_sessions")
      .select("id, status, score, submitted_at, device_hash, issued_at")
      .eq("campaign_id", resolvedCampaignId);

    if (sErr) throw sErr;

    const totalPlays = sessions?.length || 0;
    const verifiedPlays = sessions?.filter(s => s.status === 'submitted').length || 0;
    const rejectedPlays = sessions?.filter(s => s.status === 'rejected' || s.status === 'expired').length || 0;

    const uniqueDevices = new Set(sessions?.map(s => s.device_hash).filter(Boolean)).size;

    const submittedScores = sessions
      ?.filter(s => s.status === 'submitted' && typeof s.score === 'number')
      .map(s => s.score)
      .sort((a, b) => a - b) || [];

    const avgScore = submittedScores.length > 0
      ? Math.round(submittedScores.reduce((a, b) => a + b, 0) / submittedScores.length)
      : 0;

    const medianScore = submittedScores.length > 0
      ? submittedScores[Math.floor(submittedScores.length / 2)]
      : 0;

    const completionRate = totalPlays > 0 ? Math.round((verifiedPlays / totalPlays) * 100) : 0;

    // Plays by hour and day aggregations
    const playsByHour: Record<string, number> = {};
    const playsByDay: Record<string, number> = {};

    sessions?.forEach(s => {
      const dateObj = new Date(s.issued_at || s.submitted_at);
      const hourKey = `${String(dateObj.getHours()).padStart(2, '0')}:00`;
      const dayKey = dateObj.toISOString().split('T')[0];

      playsByHour[hourKey] = (playsByHour[hourKey] || 0) + 1;
      playsByDay[dayKey] = (playsByDay[dayKey] || 0) + 1;
    });

    // Top 10 leaderboard
    const { data: leaderboard } = await supabaseAdmin.rpc("get_leaderboard", {
      p_campaign_id: resolvedCampaignId,
      p_window: 'all',
      p_limit: 10,
    });

    // Leads & Consents summary
    const { count: leadsCount } = await supabaseAdmin
      .from("leads")
      .select("*", { count: 'exact', head: true })
      .eq("campaign_id", resolvedCampaignId);

    const { count: consentsCount } = await supabaseAdmin
      .from("consents")
      .select("*", { count: 'exact', head: true })
      .eq("campaign_id", resolvedCampaignId);

    const reportPayload = {
      campaign_id: campaign.id,
      campaign_name: campaign.name,
      slug: campaign.slug,
      client_name: campaign.clients?.name || 'Client',
      generated_at: new Date().toISOString(),
      metrics: {
        total_plays: totalPlays,
        verified_plays: verifiedPlays,
        rejected_plays: rejectedPlays,
        unique_devices: uniqueDevices,
        average_score: avgScore,
        median_score: medianScore,
        completion_rate: completionRate,
        leads_collected: leadsCount || 0,
        consents_recorded: consentsCount || 0,
      },
      plays_by_hour: playsByHour,
      plays_by_day: playsByDay,
      top_leaderboard: leaderboard || [],
    };

    return new Response(JSON.stringify(reportPayload), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
