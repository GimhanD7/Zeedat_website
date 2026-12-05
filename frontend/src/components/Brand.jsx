export default function Brand({ footer = false }) {
  return (
    <a href="#" className={`brand${footer ? ' brand--footer' : ''}`} aria-label="ZEEDAT home">
      <span className="brand-symbol" aria-hidden="true"><img src="/logo/zeedat-original.png" alt="" /></span>
      <span className="brand-type">ZEE<span>DAT</span><small>CONNECTING YOU, ALWAYS.</small></span>
    </a>
  );
}
