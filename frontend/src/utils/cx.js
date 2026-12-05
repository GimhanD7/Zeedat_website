/** Joins truthy class names: cx('a', cond && 'b') -> 'a b'. */
export function cx(...values) {
  return values.filter(value => typeof value === 'string' && value.trim()).join(' ');
}
