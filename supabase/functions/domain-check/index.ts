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
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { domain_id, hostname } = body;

    if (!domain_id && !hostname) {
      return new Response(JSON.stringify({ error: "Missing domain_id or hostname" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Query domain record
    let query = supabaseAdmin.from("domains").select("*");
    if (domain_id) query = query.eq("id", domain_id);
    else query = query.eq("hostname", hostname);

    const { data: domainRec, error: dErr } = await query.single();
    if (dErr || !domainRec) {
      return new Response(JSON.stringify({ error: "Domain not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Perform DNS-over-HTTPS check (Cloudflare DoH or Google DoH)
    let isVerified = false;
    try {
      const dohRes = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domainRec.hostname)}&type=CNAME`, {
        headers: { Accept: 'application/dns-json' },
      });
      const dohJson = await dohRes.json();
      if (dohJson.Answer && dohJson.Answer.length > 0) {
        // Check if CNAME points to vercel or target
        isVerified = dohJson.Answer.some((ans: any) => ans.data.includes('vercel-dns.com') || ans.data.includes('avezun'));
      }
    } catch {
      // Fallback or network error
    }

    const newStatus = isVerified ? 'verified' : 'pending';
    const verifiedAt = isVerified ? new Date().toISOString() : null;

    await supabaseAdmin
      .from("domains")
      .update({ status: newStatus, verified_at: verifiedAt })
      .eq("id", domainRec.id);

    return new Response(
      JSON.stringify({
        success: true,
        hostname: domainRec.hostname,
        status: newStatus,
        verified_at: verifiedAt,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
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
