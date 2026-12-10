import { Component, useEffect } from 'react';
import { Button, Container, ErrorState, LoadingRegion, Section, Skeleton, SkeletonText } from '../components/ui/index.js';
import { sectionComponents } from '../components/home/registry.js';
import useHomepageContent from '../hooks/useHomepageContent.js';
import useSeo from '../hooks/useSeo.js';
import '../styles/home.css';

/** One broken CMS section must not take the page down: it is skipped (and logged in development). */
class SectionBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { if (import.meta.env.DEV) console.error(`[homepage] section "${this.props.id}" failed`, error); }
  render() { return this.state.failed ? null : this.props.children; }
}

function HomeSkeleton() {
  return (
    <Section tone="dark" className="hp-skeleton">
      <Container>
        <Skeleton width="40%" height="1rem" />
        <Skeleton width="80%" height="5rem" style={{ marginTop: 'var(--space-6)' }} />
        <div style={{ marginTop: 'var(--space-6)', maxWidth: '36rem' }}><SkeletonText lines={2} /></div>
      </Container>
    </Section>
  );
}

/** The section list, drawn through the type registry. Also used by the CMS preview. */
export function HomeSections({ sections }) {
  return sections.map(section => {
    const SectionComponent = sectionComponents[section.type];
    return (
      <SectionBoundary key={section.id} id={section.id}>
        <SectionComponent id={section.id} tone={section.tone} {...section.props} />
      </SectionBoundary>
    );
  });
}

/** Homepage. Section order, tone and content come from the CMS (defaults: content/homepage.js). */
export default function HomePage() {
  const { status, content, retry } = useHomepageContent();

  useSeo('home');

  // In-page anchors (#care, #newsletter …) can only resolve once sections exist.
  useEffect(() => {
    if (status !== 'ready') return;
    const hash = window.location.hash;
    if (hash.length > 1 && !hash.startsWith('#/')) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [status]);

  if (status === 'error') {
    return (
      <Section tone="light">
        <Container>
          <h1 className="zd-visually-hidden" id="home-title">ZEEDAT</h1>
          <ErrorState title="The homepage didn’t load" headingLevel={2} actions={<Button onClick={retry}>Try again</Button>}>
            Please try again. Navigation and search above still work.
          </ErrorState>
        </Container>
      </Section>
    );
  }

  return (
    <LoadingRegion loading={status === 'loading'} label="Loading the homepage">
      {status === 'loading' ? <HomeSkeleton /> : <HomeSections sections={content.sections} />}
    </LoadingRegion>
  );
}
