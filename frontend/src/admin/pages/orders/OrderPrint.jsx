import { createPortal } from 'react-dom';
import { currentCompany } from '../../../services/companyService.js';
import { formatCalendarDate, todayInSriLanka } from '../../../utils/dates.js';
import { addressLines, fulfilmentLabel, money, orderTotals } from '../../format.js';

/**
 * Order summary for paper, shown only when printing (styles/admin.css). It is
 * rendered beside the app so the print styles can hide everything else. It is
 * not a tax invoice: that needs the confirmed company and tax details.
 */
export default function OrderPrint({ order }) {
  const company = currentCompany();
  const block = lines => <p>{lines.filter(Boolean).map(line => <span key={line}>{line}</span>)}</p>;
  return createPortal(
    <article className="ad-print">
      <header className="ad-print__header">
        <img src="/logo/zeedat-original.png" alt="ZEEDAT" width="96" height="96" />
        <div>
          <h1>Order summary</h1>
          <p>{order.reference}</p>
          <p>Placed {formatCalendarDate(todayInSriLanka(new Date(order.createdAt)))}</p>
        </div>
      </header>
      {order.isSample && <p className="ad-print__sample">SAMPLE. This is not a real order.</p>}
      <div className="ad-print__cols">
        <section><h2>Customer</h2>{block([order.contact.name, order.contact.phone, order.contact.email])}</section>
        <section><h2>{fulfilmentLabel(order.fulfilment)}</h2>{block(order.address ? addressLines(order.address) : ['Store to be confirmed'])}</section>
        <section><h2>Payment</h2>{block([order.paymentMethodLabel, order.paymentLabel, order.paymentReference && `Reference ${order.paymentReference}`])}</section>
      </div>
      <table>
        <thead><tr><th>Product</th><th>Unit price</th><th>Quantity</th><th>Total</th></tr></thead>
        <tbody>{order.lines.map((line, index) => <tr key={index}><td>{[line.name, line.option].filter(Boolean).join(', ')}</td><td>{money(line.unitPrice)}</td><td>{line.quantity}</td><td>{money(line.unitPrice * line.quantity)}</td></tr>)}</tbody>
        <tfoot>{orderTotals(order).map(({ label, value }) => <tr key={label}><th colSpan={3}>{label}</th><td>{value}</td></tr>)}</tfoot>
      </table>
      <footer>
        <p>Status: {order.statusLabel}. This summary is not a tax invoice.</p>
        <p>{[company.name, company.phone, company.email].filter(Boolean).join(' · ')}</p>
      </footer>
    </article>,
    document.body,
  );
}
