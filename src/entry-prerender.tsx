import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { AppRoutes } from '@/app/AppRoutes';
import {
  renderHeadTagsHtml,
  SeoCollectorContext,
  type SeoMetadata,
} from '@/lib/seo';

export async function renderRoute(url: string): Promise<{
  appHtml: string;
  headHtml: string;
}> {
  let collectedMeta: SeoMetadata | null = null;
  const collectSeo = (meta: SeoMetadata) => {
    collectedMeta = meta;
  };

  const appHtml = renderToString(
    <StrictMode>
      <SeoCollectorContext.Provider value={collectSeo}>
        <StaticRouter location={url}>
          <AppRoutes />
        </StaticRouter>
      </SeoCollectorContext.Provider>
    </StrictMode>,
  );

  const headHtml = collectedMeta ? renderHeadTagsHtml(collectedMeta) : '';

  return { appHtml, headHtml };
}
