import { money } from "../../shared/money";
import { products } from "./index";

export default function Products() {
  return (
    <>
      <h1>Products</h1>
      <ul className="paper">
        {Object.entries(products).map(([name, value]) => (
          <li key={name}>
            <span>{name}</span>
            <strong>{money(value)}</strong>
          </li>
        ))}
      </ul>
    </>
  );
}
