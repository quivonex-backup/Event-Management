import { useEffect, useRef } from "react";
import { formatINR, formatPriceUnit } from "../../api/platform";
import { usePackage } from "../../context/PackageContext";
import "./package-comparison.css";

export function CompareButtons() {
  const { items, compareCategory } = usePackage();
  const listings = items.filter(item => item.listingId);
  const categories = new Map(listings.map(item => [item.categoryId, item.categoryName]));
  return <>{Array.from(categories, ([id, name]) => {
    const count = listings.filter(item => item.categoryId === id).length;
    return count > 1 && (
      <button key={id} type="button" className="btn btn-primary btn-sm" onClick={() => compareCategory(id)}>
        Compare {name} ({count})
      </button>
    );
  })}</>;
}

export default function PackageComparison() {
  const { items, estimatedTotal, comparison, compareCategory, removeItem, showToast } = usePackage();
  const dialog = useRef<HTMLDialogElement>(null);
  const options = items.filter(item => item.listingId && item.categoryId === comparison);
  const open = options.length > 1;
  useEffect(() => {
    const node = dialog.current;
    if (!node || !open) return;
    node.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      node.close();
      document.body.style.overflow = previous;
    };
  }, [open]);
  if (!open) return null;

  const costs = options.map(item => item.price * item.quantity);
  const base = estimatedTotal - costs.reduce((sum, cost) => sum + cost, 0);
  const comparable = options.every(item => item.price > 0 && item.priceUnit === options[0].priceUnit && item.quantity === options[0].quantity);
  const lowest = Math.min(...costs);
  const close = () => compareCategory(null);

  return (
    <dialog ref={dialog} className="plan-compare" aria-labelledby="compare-title" onCancel={close}>
      <header>
        <h2 id="compare-title">Compare {options[0].categoryName}</h2>
        <button type="button" className="btn btn-secondary btn-sm" onClick={close}>Keep all</button>
      </header>
      <p>Choosing one removes the other listings shown here from your package. All other services stay in place.</p>
      {!comparable && <p>Check the units and quantities before comparing costs. Final prices depend on supplier quotes.</p>}
      <div className="plan-options" tabIndex={0} role="region" aria-label="Supplier comparison">
        {options.map((item, index) => (
          <article key={item.id}>
            {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <div className="plan-initial">{item.supplierName.slice(0,1)}</div>}
            <div>
              <h3>{item.supplierName}</h3>
              {item.title} · {item.city}
            </div>
            <div>
              <small>Reviews</small>
              {Number(item.rating_average) > 0 ? `★ ${Number(item.rating_average).toFixed(1)} / 5 (${item.rating_count ?? 0})` : "No rating available"}
            </div>
            <div>
              <small>Listed rate</small>
              {item.price > 0 ? formatINR(item.price) : "Request quote"} {formatPriceUnit(item.priceUnit)} × {item.quantity}
            </div>
            <div>
              <small>Service estimate</small>
              <strong>{item.price > 0 ? formatINR(costs[index]) : "Pending quote"}</strong>
              {comparable && costs[index] === lowest && costs.some(cost => cost > lowest) && <span className="badge">Lowest cost</span>}
            </div>
            <div>
              <small>Package with this choice</small>
              <strong>{item.price > 0 ? formatINR(base + costs[index]) : "Pending quote"}</strong>
            </div>
            <button type="button" className="btn btn-primary" aria-label={`Keep only ${item.title} from this comparison`} onClick={() => {
              options.filter(other => other.id !== item.id).forEach(other => removeItem(other.id));
              close();
              showToast(`Kept ${item.title} in your package`, { tone: "success" });
            }}>Keep only this</button>
          </article>
        ))}
      </div>
    </dialog>
  );
}
