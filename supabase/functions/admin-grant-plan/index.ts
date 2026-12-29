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
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify platform admin
    const { data: isAdmin } = await supabaseAdmin.rpc("is_platform_admin");
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden: Platform admin access required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { org_id, plan_key, plays_included, clients_included, campaigns_included, valid_from, valid_to, white_label, custom_domain } = body;

    if (!org_id || !plan_key) {
      return new Response(JSON.stringify({ error: "Missing org_id or plan_key" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Insert new entitlement record
    const { data: ent, error: entErr } = await supabaseAdmin
      .from("entitlements")
      .insert({
        org_id,
        plan_key,
        plays_included: plays_included ?? 5000,
        clients_included: clients_included ?? 10,
        campaigns_included: campaigns_included ?? 5,
        valid_from: valid_from || new Date().toISOString(),
        valid_to: valid_to || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        white_label: Boolean(white_label),
        custom_domain: Boolean(custom_domain),
      })
      .select()
      .single();

    if (entErr) throw entErr;

    // Audit log
    await supabaseAdmin.from("audit_log").insert({
      org_id,
      actor_id: user.id,
      action: "admin_grant_plan",
      target_table: "entitlements",
      target_id: ent.id,
      metadata: { plan_key, white_label, custom_domain },
    });

    return new Response(JSON.stringify({ success: true, entitlement: ent }), {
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
