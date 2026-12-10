import { useState } from 'react';
import { Plus, Trash2, WandSparkles, X } from 'lucide-react';
import { Button, Checkbox, IconButton, Select, TextField } from '../../../components/ui/index.js';
import { MAX_AXES } from '../../../config/adminProducts.js';
import { VARIANT_AXES } from '../../../config/productDetail.js';
import { stockOf, suggestSku, syncVariants, variantName } from '../../../utils/adminProduct.js';
import Panel from '../../components/Panel.jsx';
import { plural } from '../../format.js';

/** Adds one option at a time (Enter or the button); options already there are ignored. */
function OptionInput({ index, axis, error, onAdd, onRemove }) {
  const [draft, setDraft] = useState('');
  const id = `axis-${index}-option`;
  function add() {
    const value = draft.trim().slice(0, 40);
    if (value && !axis.options.some(option => option.toLowerCase() === value.toLowerCase())) onAdd(value);
    setDraft('');
    document.getElementById(id)?.focus();
  }
  return (
    <div className="ad-options">
      <div className="ad-options__add">
        <TextField id={id} label="Options" value={draft} error={error} placeholder="Type an option, then press Enter" autoComplete="off" onChange={event => setDraft(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); add(); } }} />
        <Button variant="outline" onClick={add}>Add option</Button>
      </div>
      {axis.options.length > 0 && (
        <ul className="ad-chips" aria-label="Options added">
          {axis.options.map(option => <li key={option}>{option}<button type="button" onClick={() => { onRemove(option); document.getElementById(id)?.focus(); }}><X size={14} aria-hidden="true" /><span className="zd-visually-hidden">Remove {option}</span></button></li>)}
        </ul>
      )}
    </div>
  );
}

/**
 * Options (colour, storage ...) and the SKU, prices and low-stock level of
 * every resulting variant. Editing the options keeps what was already entered
 * for variants that still exist (utils/adminProduct.js syncVariants).
 */
export default function VariantEditor({ product, errors, onChange }) {
  const { axes, variants } = product;
  const setAxes = next => onChange({ axes: next, variants: syncVariants({ ...product, axes: next }) });
  const setAxis = (index, changes) => setAxes(axes.map((axis, position) => (position === index ? { ...axis, ...changes } : axis)));
  const setVariant = (index, changes) => onChange({ variants: variants.map((variant, position) => (position === index ? { ...variant, ...changes } : variant)) });
  const simple = variants.length === 1 && !Object.keys(variants[0].options).length;
  const suggestAll = () => onChange({ variants: variants.map(variant => (variant.sku ? variant : { ...variant, sku: suggestSku(product, variant.options) })) });

  return (
    <Panel title="Variants, SKUs and prices" description={`Prices in LKR. ${simple ? 'One version of this product. Add an option type if it comes in colours, sizes or capacities.' : `${plural(variants.length, 'variant')} from the options below.`}`}
      actions={variants.some(variant => !variant.sku) && <Button size="sm" variant="outline" iconStart={<WandSparkles size={15} aria-hidden="true" />} onClick={suggestAll}>Suggest SKUs</Button>}>
      <div className="ad-axes">
        {axes.map((axis, index) => (
          <fieldset key={index} className="ad-axis">
            <legend className="zd-visually-hidden">Option type {index + 1}</legend>
            <Select id={`axis-${index}`} label="Option type" value={axis.key} error={errors[`axis-${index}`]} onChange={event => setAxis(index, { key: event.target.value })}
              options={[{ value: '', label: 'Choose a type' }, ...VARIANT_AXES.filter(item => item.key === axis.key || !axes.some(other => other.key === item.key)).map(item => ({ value: item.key, label: item.label }))]} />
            <OptionInput index={index} axis={axis} error={errors[`axis-${index}-option`]} onAdd={option => setAxis(index, { options: [...axis.options, option] })} onRemove={option => setAxis(index, { options: axis.options.filter(item => item !== option) })} />
            <IconButton className="ad-axis__remove" label={`Remove option type ${index + 1}`} icon={<Trash2 size={17} />} onClick={() => setAxes(axes.filter((_, position) => position !== index))} />
          </fieldset>
        ))}
        {axes.length < MAX_AXES && <Button size="sm" variant="outline" iconStart={<Plus size={15} aria-hidden="true" />} onClick={() => setAxes([...axes, { key: '', options: [] }])}>Add option type</Button>}
        {!axes.length && errors['axis-0-option'] && <p className="zd-error" id="axis-0-option" tabIndex={-1}>{errors['axis-0-option']}</p>}
      </div>

      <div className="ad-variants">
        {variants.map((variant, index) => {
          const name = variantName(variant.options);
          const input = (field, key, changes = {}) => ({ id: `variant-${index}-${key}`, value: variant[field] ?? '', error: errors[`variant-${index}-${key}`], autoComplete: 'off', onChange: event => setVariant(index, { [field]: event.target.value }), ...changes });
          return (
            <fieldset key={variant.id || name || 'single'} className="ad-variant">
              <legend>{name || 'Single version'}<span className="ad-muted"> · {stockOf(variant)} in stock</span></legend>
              <TextField label="SKU" {...input('sku', 'sku', { onChange: event => setVariant(index, { sku: event.target.value.toUpperCase().replace(/\s/g, '-') }) })} maxLength={40} spellCheck={false} />
              <TextField label="Regular price" inputMode="decimal" {...input('price', 'price')} />
              <TextField label="Promotional price" inputMode="decimal" {...input('promoPrice', 'promo')} />
              <TextField label="Low-stock level" inputMode="numeric" {...input('reorderLevel', 'level')} />
              {!simple && <Checkbox label="Available to buy" checked={variant.active} onChange={event => setVariant(index, { active: event.target.checked })} />}
            </fieldset>
          );
        })}
      </div>
    </Panel>
  );
}
