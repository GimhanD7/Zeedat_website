import { useState } from 'react';
import { Download, FileUp } from 'lucide-react';
import { Button, toast } from '../../../components/ui/index.js';
import { can } from '../../../config/admin.js';
import { CSV_COLUMNS, IMPORT_LIMITS, PRODUCT_STATUSES } from '../../../config/adminProducts.js';
import { applyProductImport, checkProductImport, exportProducts, getCatalogueOptions } from '../../../services/adminService.js';
import { useAdminStore } from '../../../store/adminStore.js';
import { formatBytes } from '../../../utils/attachments.js';
import { toCsv } from '../../../utils/csv.js';
import { todayInSriLanka } from '../../../utils/dates.js';
import { downloadText } from '../../../utils/download.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import AdminPage from '../../components/AdminPage.jsx';
import { Figures, Status } from '../../components/Bits.jsx';
import DataTable from '../../components/DataTable.jsx';
import { FilterSelect } from '../../components/ListControls.jsx';
import Panel from '../../components/Panel.jsx';
import { money, plural } from '../../format.js';
import useAdminData from '../../hooks/useAdminData.js';
import ProductNav from './ProductNav.jsx';

const ACTIONS = { update: ['done', 'Update'], create: ['active', 'New draft'], skip: ['stopped', 'Skipped'] };
const COLUMNS = [
  { key: 'sku', header: 'SKU', primary: true, render: row => row.values.sku || `Row ${row.line}` },
  { key: 'line', header: 'File row', align: 'end', sortable: true },
  { key: 'name', header: 'Product', render: row => row.values.product_name },
  { key: 'price', header: 'Regular price', align: 'end', render: row => money(row.values.price) || 'Not valid' },
  { key: 'action', header: 'Result', sortable: true, render: row => <><Status tone={ACTIONS[row.action][0]}>{ACTIONS[row.action][1]}</Status>{row.problems.map(problem => <span key={problem} className="ad-block ad-problem">{problem}</span>)}</> },
];

export default function ImportExportPage() {
  const manage = can(useAdminStore(state => state.session), 'products.manage');
  const { data: options } = useAdminData(() => getCatalogueOptions(), []);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(null);
  const [file, setFile] = useState(null); // { name, text, rows }
  const [problem, setProblem] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const count = action => file?.rows.filter(row => row.action === action).length || 0;

  async function exportFile() {
    setBusy('export');
    try {
      const rows = await exportProducts({ status });
      downloadText(`zeedat-products-${todayInSriLanka()}.csv`, toCsv(CSV_COLUMNS, rows), 'text/csv');
      toast.success('Export ready', { message: plural(rows.length, 'row') });
    } catch (error) { toast.error('The export failed', { message: error.message }); } finally { setBusy(null); }
  }
  function template() {
    const category = options?.categories[0];
    downloadText('zeedat-product-template.csv', toCsv(CSV_COLUMNS, [{ sku: 'EXAMPLE-SKU-1', product_name: 'Example product', option: '', category: category?.slug || '', subcategory: category?.subcategories[0]?.slug || '', brand: options?.brands[0]?.slug || '', status: 'draft', regular_price: 10000, promo_price: '', low_stock_level: 5, stock: '' }]), 'text/csv');
  }
  async function choose(chosen) {
    if (!chosen) return;
    setProblem(null);
    setFile(null);
    if (!/\.csv$/i.test(chosen.name)) { setProblem('Choose a file that ends in .csv. In a spreadsheet, use “Save as CSV”.'); return; }
    if (chosen.size > IMPORT_LIMITS.maxBytes) { setProblem(`The file is larger than ${formatBytes(IMPORT_LIMITS.maxBytes)}. Split it into smaller files.`); return; }
    setBusy('check');
    try {
      const text = await chosen.text();
      const { error, rows } = await checkProductImport(text);
      if (error) setProblem(error); else setFile({ name: chosen.name, text, rows });
    } catch (error) { setProblem(error.message); } finally { setBusy(null); }
  }

  return (
    <AdminPage title="Import and export" description="Move product names, SKUs and prices in and out as a CSV file.">
      <ProductNav />
      <div className="ad-stack-lg">
        <Panel title="Export" description="One row per SKU, with stock for reference.">
          <div className="ad-inline">
            <FilterSelect label="Products to export" all="All except archived" value={status} onChange={setStatus} options={PRODUCT_STATUSES} />
            <Button variant="outline" loading={busy === 'export'} iconStart={<Download size={16} aria-hidden="true" />} onClick={exportFile}>Export CSV</Button>
          </div>
        </Panel>
        {manage && (
          <Panel title="Import" description="You see what will change before anything is saved.">
            <ul className="ad-notes">
              <li>A SKU that exists is updated: name, prices and low-stock level.</li>
              <li>A new SKU becomes a draft product. Complete its specifications before you publish it.</li>
              <li>Stock is never imported. Use a stock adjustment, so every change has a reason.</li>
            </ul>
            <div className="ad-inline">
              <Button variant="outline" iconStart={<Download size={16} aria-hidden="true" />} onClick={template}>Download template</Button>
              <span className="ad-file">
                <input id="import-file" type="file" accept=".csv,text/csv" aria-describedby="import-hint" disabled={Boolean(busy)} onChange={event => { choose(event.target.files[0]); event.target.value = ''; }} />
                <label htmlFor="import-file"><FileUp size={16} aria-hidden="true" />{busy === 'check' ? 'Checking the file…' : 'Choose CSV file'}</label>
              </span>
              <span id="import-hint" className="ad-muted">Up to {IMPORT_LIMITS.maxRows} rows, {formatBytes(IMPORT_LIMITS.maxBytes)}</span>
            </div>
            {problem && <p className="ad-failure" role="alert">{problem}</p>}
            {file && (
              <div className="ad-import" aria-live="polite">
                <h3>{file.name}</h3>
                <Figures items={[['To update', count('update')], ['New drafts', count('create')], ['Skipped', count('skip')]]} />
                <DataTable caption="Import check" rowKey="line" rows={file.rows} columns={COLUMNS} pageSize={10} />
                <div className="ad-inline">
                  <Button disabled={!count('update') && !count('create')} onClick={() => setConfirming(true)}>Import {plural(count('update') + count('create'), 'row')}</Button>
                  <Button variant="outline" onClick={() => setFile(null)}>Discard file</Button>
                </div>
              </div>
            )}
          </Panel>
        )}
      </div>
      <ActionDialog open={confirming} onClose={() => setConfirming(false)} title="Import these products?" confirmLabel="Import products"
        onConfirm={async () => {
          const result = await applyProductImport(file.text);
          setFile(null);
          toast.success('Import finished', { message: `${result.updated} updated, ${plural(result.created, 'draft')} created, ${result.skipped} skipped.` });
        }}>
        <p>{plural(count('update'), 'SKU')} will get new names and prices, and published products change in the store at once. {plural(count('create'), 'draft')} will be created. {plural(count('skip'), 'row')} with problems will be left out.</p>
      </ActionDialog>
    </AdminPage>
  );
}
