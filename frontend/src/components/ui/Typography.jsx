import { cx } from '../../utils/cx.js';

const levels = ['display', 'h1', 'h2', 'h3', 'h4'];

/** Visual size is independent of semantic level: <Heading as="h2" size="display">. */
export function Heading({ as: Tag = 'h2', size, className, children, ...props }) {
  const visual = levels.includes(size) ? size : levels.includes(Tag) ? Tag : 'h2';
  return <Tag className={cx(`zd-${visual}`, className)} {...props}>{children}</Tag>;
}

export function Eyebrow({ as: Tag = 'p', className, children, ...props }) {
  return <Tag className={cx('zd-eyebrow', className)} {...props}>{children}</Tag>;
}

const textVariants = { lead: 'zd-lead', body: 'zd-body', small: 'zd-small', caption: 'zd-caption' };

export function Text({ as: Tag = 'p', variant = 'body', className, children, ...props }) {
  return <Tag className={cx(textVariants[variant] || textVariants.body, className)} {...props}>{children}</Tag>;
}
