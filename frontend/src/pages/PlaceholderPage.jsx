import { useEffect } from 'react';
import { Construction, SearchX } from 'lucide-react';
import { Breadcrumbs, Button, Container, EmptyState, Eyebrow, Heading, Section } from '../components/ui/index.js';
import { categoryHref, homeHref } from '../utils/routes.js';
import { describeRoute } from '../utils/pageMeta.js';

/** Temporary destination for navigation links whose module has not been built yet. */
export default function PlaceholderPage({ route }) {
  const page = describeRoute(route);
  const title = page ? page.title : 'Page not found';
  useEffect(() => {
    document.title = `${title} | ZEEDAT`;
    return () => { document.title = 'ZEEDAT — Connecting You, Always.'; };
  }, [title]);

  return (
    <Section tone="light" className="zd-placeholder">
      <Container>
        {page && <Breadcrumbs items={page.crumbs} />}
        <div className="zd-placeholder__head">
          {page && <Eyebrow>{page.eyebrow}</Eyebrow>}
          <Heading as="h1" size="h1" id="page-title" tabIndex={-1}>{title}</Heading>
        </div>
        {page ? (
          <EmptyState icon={<Construction size={28} />} title={page.notice?.title || 'This page is on its way'} headingLevel={2}
            actions={<Button href={homeHref()} variant="secondary">Back to home</Button>}>
            {page.notice?.text || 'We’re still building this part of the ZEEDAT store. Navigation works today; products, prices and accounts will appear here in later releases.'}
          </EmptyState>
        ) : (
          <EmptyState icon={<SearchX size={28} />} title="We couldn’t find that page" headingLevel={2}
            actions={<Button href={homeHref()}>Back to home</Button>}>
            The link may be incorrect or the page may have moved.
          </EmptyState>
        )}
        {page?.category && (
          <nav className="zd-placeholder__links" aria-label={`${page.category.label} categories`}>
            {page.category.groups.map(group => (
              <div key={group.title}>
                <h2 className="zd-mega__group-title">{group.title}</h2>
                <ul>{group.links.map(link => <li key={link.slug}><a className="zd-link" href={categoryHref(page.category.slug, link.slug)}>{link.label}</a></li>)}</ul>
              </div>
            ))}
          </nav>
        )}
      </Container>
    </Section>
  );
}
