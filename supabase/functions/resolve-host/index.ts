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
    const url = new URL(req.url);
    const hostname = url.searchParams.get("hostname") || req.headers.get("X-Forwarded-Host") || req.headers.get("Host");

    if (!hostname) {
      return new Response(JSON.stringify({ error: "Missing hostname" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cleanHost = hostname.split(':')[0].toLowerCase();

    const { data: domainRec, error: dErr } = await supabaseAdmin
      .from("domains")
      .select("campaign_id, org_id, status, campaigns(slug, id)")
      .eq("hostname", cleanHost)
      .eq("status", "verified")
      .single();

    if (dErr || !domainRec || !domainRec.campaigns) {
      return new Response(JSON.stringify({ resolved: false, hostname: cleanHost }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        resolved: true,
        hostname: cleanHost,
        org_id: domainRec.org_id,
        campaign_id: domainRec.campaign_id,
        slug: domainRec.campaigns.slug,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "public, max-age=60" },
      }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
