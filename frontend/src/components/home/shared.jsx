import { ArrowRight } from 'lucide-react';
import { Eyebrow, Heading, Section, Text } from '../ui/index.js';
import useReveal from '../../hooks/useReveal.js';
import { cx } from '../../utils/cx.js';
import { hrefFor } from '../../utils/routes.js';

/** Wraps the `accent` words of a title in the brand underline (yellow on dark). */
export function withAccent(title, accent) {
  if (!accent || !title.includes(accent)) return title;
  const index = title.lastIndexOf(accent);
  return <>{title.slice(0, index)}<span className="zd-accent">{accent}</span>{title.slice(index + accent.length)}</>;
}

/** Section band for the homepage: anchor id, tone, heading label and entrance motion. */
export function HomeSection({ id, tone = 'light', className, children, labelledBy = `${id}-title`, ...props }) {
  const ref = useReveal();
  return (
    <Section ref={ref} id={id} tone={tone} className={cx('hp-section', className)} aria-labelledby={labelledBy} {...props}>
      {children}
    </Section>
  );
}

/** Eyebrow + h2 (+ text and a text link). `id` feeds the section's aria-labelledby. */
export function SectionHead({ id, eyebrow, title, accent, text, link, className, align = 'split' }) {
  return (
    <div className={cx('hp-head', `hp-head--${align}`, className)}>
      <div className="hp-head__text">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <Heading as="h2" size="h2" id={`${id}-title`}>{withAccent(title, accent)}</Heading>
        {text && <Text variant="lead">{text}</Text>}
      </div>
      {link && <ArrowLink cta={link} />}
    </div>
  );
}

/** Text link with a trailing arrow, from a CMS call-to-action { label, link }. */
export function ArrowLink({ cta, className }) {
  if (!cta) return null;
  return (
    <a className={cx('hp-arrow-link', className)} href={hrefFor(cta.link)}>
      <span>{cta.label}</span><ArrowRight size={18} aria-hidden="true" />
    </a>
  );
}


/** Two-digit index numbers for editorial lists: 1 -> "01". */
export const indexNumber = value => String(value).padStart(2, '0');
