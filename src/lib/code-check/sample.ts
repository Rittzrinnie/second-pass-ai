export const SAMPLE_CHECKOUT = `export function Checkout() {
  return (
    <form className="checkout">
      <img className="product-image" src="/honey.png" alt="" />
      <h2>Linden honey, 250 g</h2>
      <input type="email" placeholder="Email" />
      <p className="error">Enter a valid email address.</p>
      <input placeholder="Card number" style={{ color: "#8a8a8a", backgroundColor: "#6b6b6b" }} />
      <div className="pay" onClick={() => submit()} style={{ backgroundColor: "#6b6b6b", color: "#8a8a8a" }}>
        Pay
      </div>
      <style>{\`.checkout :focus { outline: none; }\`}</style>
    </form>
  );
}
`;
