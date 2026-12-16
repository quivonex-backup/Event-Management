import type { ListingMenu } from "../../lib/listingMenus";

export default function ListingMenus({ menus, change }: {
  menus: ListingMenu[];
  change: (menus: ListingMenu[]) => void;
}) {
  function update(index: number, patch: Partial<ListingMenu>) {
    change(menus.map((menu, i) => i === index ? { ...menu, ...patch } : menu));
  }

  return <fieldset className="venue-fields listing-menus">
    <legend>Menus &amp; pricing</legend>
    <small>Add one price per menu. Customers see these options separately from the base rate.</small>
    {menus.map((menu, index) => <div className="menu-entry" key={index}>
      <div className="listing-heading">
        <strong>Menu {index + 1}</strong>
        <button className="btn btn-ghost btn-sm" type="button" aria-label={"Remove menu " + (index + 1)}
          onClick={() => change(menus.filter((_, i) => i !== index))}>Remove</button>
      </div>
      <div className="ek-grid-2">
        <label className="field">Menu name *
          <input required maxLength={80} value={menu.name} placeholder="Classic vegetarian"
            onChange={e => update(index, { name: e.target.value })} />
        </label>
        <label className="field">Price per plate (₹) *
          <input required type="number" min="0.01" step="0.01" placeholder="850" value={menu.price}
            onChange={e => update(index, { price: e.target.value })} />
        </label>
      </div>
      <label className="field">What's included (optional)
        <input value={menu.items} maxLength={300} placeholder="Two starters, main course, rice and dessert"
          onChange={e => update(index, { items: e.target.value })} />
      </label>
    </div>)}
    <button type="button" className="btn btn-secondary" onClick={() => change([...menus, { name: "", price: "", items: "" }])}>
      {menus.length ? "+ Add another menu" : "+ Add menu"}
    </button>
  </fieldset>;
}
