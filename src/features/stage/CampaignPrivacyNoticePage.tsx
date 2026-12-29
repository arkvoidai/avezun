import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Container } from '@/components/Container';
import { Eyebrow } from '@/components/Eyebrow';
import { Section } from '@/components/Section';
import { readSupabaseEnvConfig } from '@/lib/env';

export default function CampaignPrivacyNoticePage() {
  const { slug } = useParams<{ slug: string }>();
  const [noticeText, setNoticeText] = useState<string>('Loading privacy notice...');
  const orgName = 'Event Organiser';

  useEffect(() => {
    document.title = `Privacy Notice — ${slug ?? 'Event'} — Avezun`;
    const env = readSupabaseEnvConfig();
    if (!env || !slug) return;

    async function load() {
      try {
        const res = await fetch(`${env!.url}/storage/v1/object/public/published-assets/${encodeURIComponent(slug!)}/latest.json`);
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { consent?: { text?: string }; [key: string]: unknown };
        if (data?.consent?.text) {
          setNoticeText(data.consent.text);
        }
      } catch {
        setNoticeText('Draft — review before use. Event organiser privacy notice applies.');
      }
    }
    void load();
  }, [slug]);

  return (
    <Section tone="light" className="py-16">
      <Container size="text">
        <div className="space-y-6">
          <Eyebrow>Event Privacy Notice</Eyebrow>
          <h1 className="text-[32px] font-semibold tracking-tight">Privacy Policy for Campaign ({slug})</h1>
          <p className="text-[length:var(--text-small)] text-[var(--text-2)]">
            Hosted on behalf of {orgName} by Avezun as data processor.
          </p>

          <div className="p-6 rounded-[var(--radius-card-md)] bg-[var(--bg-alt)] space-y-4">
            <h2 className="text-[18px] font-semibold">Organiser Notice Text</h2>
            <p className="text-[length:var(--text-small)] whitespace-pre-wrap leading-relaxed">{noticeText}</p>
          </div>

          <div className="p-6 rounded-[var(--radius-card-md)] border border-[var(--line)] space-y-4 text-[length:var(--text-small)] text-[var(--text-2)]">
            <h3 className="font-semibold text-[var(--text)]">Avezun Data Processor Statement</h3>
            <p>
              Avezun acts strictly as a technology platform and data processor. Personal lead details and consents are stored securely in Supabase with tenant isolation, strict RLS, and automated retention purges as configured by the organiser.
            </p>
          </div>

          <div>
            <Link to="/" className="text-[length:var(--text-small)] font-medium text-[var(--link)] hover:underline">
              ← Back to Avezun
            </Link>
          </div>
        </div>
      </Container>
    </Section>
  );
}
