import { cx } from '../../utils/cx.js';
import { axisOptionStates, selectOption } from '../../utils/variants.js';

/**
 * One radio group per variant axis (colour, storage, configuration ...).
 * Native radios give arrow-key navigation; each option says when the variant
 * it selects is out of stock. Choosing an option that does not exist with the
 * current choices switches to the closest existing variant.
 */
export default function VariantSelector({ product, selection, onChange, idPrefix = 'variant', compact = false }) {
  const axes = product.variantAxes || [];
  if (!axes.length) return null;
  return (
    <div className={cx('pd-variants', compact && 'pd-variants--compact')}>
      {axes.map(axis => {
        const states = axisOptionStates(product, selection, axis);
        const current = states.find(option => option.selected);
        return (
          <fieldset key={axis.key} className="pd-variant">
            <legend className="pd-variant__legend">
              {axis.label}{current && <span className="pd-variant__current">: {current.label}</span>}
            </legend>
            <div className="pd-variant__options">
              {states.map(option => {
                const out = option.availability === 'out-of-stock';
                return (
                  <label key={option.value} className={cx('pd-option', option.selected && 'is-selected', out && 'is-out')}>
                    <input type="radio" name={`${idPrefix}-${axis.key}`} value={option.value} checked={option.selected}
                      onChange={() => onChange(selectOption(product, selection, axis.key, option.value))} />
                    <span className="pd-option__label">{option.label}</span>
                    {out && <span className="pd-option__status">Out of stock</span>}
                    {!option.exists && <span className="zd-visually-hidden">, also changes your other choices</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
