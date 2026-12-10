import { LayoutGrid, List, SlidersHorizontal, X } from 'lucide-react';
import { Button, Select } from '../ui/index.js';
import { SORT_OPTIONS } from '../../config/catalogue.js';
import { cx } from '../../utils/cx.js';

/** Sort, grid/list switch and (below 1024px) the button that opens the filter drawer. */
export function CatalogueToolbar({ sort, view, activeCount, filtersOpen, onOpenFilters, onSort, onView }) {
  return (
    <div className="ct-toolbar">
      <Button variant="outline" className="ct-toolbar__filters" aria-haspopup="dialog" aria-expanded={filtersOpen}
        iconStart={<SlidersHorizontal size={18} aria-hidden="true" />} onClick={onOpenFilters}>
        Filters{activeCount > 0 && <><span className="ct-toolbar__badge" aria-hidden="true">{activeCount}</span><span className="zd-visually-hidden">, {activeCount} active</span></>}
      </Button>
      <Select className="ct-toolbar__sort" label="Sort by" value={sort} options={SORT_OPTIONS} onChange={event => onSort(event.target.value)} />
      <div className="ct-view" role="group" aria-label="Product layout">
        <button type="button" className={cx('ct-view__button', view === 'grid' && 'is-active')} aria-pressed={view === 'grid'} onClick={() => onView('grid')} title="Grid view">
          <LayoutGrid size={18} aria-hidden="true" /><span className="zd-visually-hidden">Grid view</span>
        </button>
        <button type="button" className={cx('ct-view__button', view === 'list' && 'is-active')} aria-pressed={view === 'list'} onClick={() => onView('list')} title="List view">
          <List size={18} aria-hidden="true" /><span className="zd-visually-hidden">List view</span>
        </button>
      </div>
    </div>
  );
}

export function ActiveFilters({ chips, onRemove, onClear }) {
  if (!chips.length) return null;
  return (
    <div className="ct-active" role="region" aria-label="Active filters">
      <ul className="ct-active__list">
        {chips.map(chip => (
          <li key={chip.id}>
            <button type="button" className="ct-chip" onClick={() => onRemove(chip)}>
              <span>{chip.label}</span><X size={14} aria-hidden="true" /><span className="zd-visually-hidden">, remove filter</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="zd-link zd-small ct-active__clear" onClick={onClear}>Clear all filters</button>
    </div>
  );
}
