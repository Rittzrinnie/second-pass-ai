import { DISCLAIMER_DE, DISCLAIMER_EN, DISCLAIMER_HEADING } from "@/lib/disclaimer";

/** The legal product disclaimer in English and German. Shown next to every result and report. */
export function ProductDisclaimer({ id = "product-disclaimer" }: { id?: string }) {
  return (
    <section className="disclaimer" aria-labelledby={id} data-testid="product-disclaimer">
      <h2 id={id}>{DISCLAIMER_HEADING}</h2>
      <p lang="en">{DISCLAIMER_EN}</p>
      <p lang="de">{DISCLAIMER_DE}</p>
    </section>
  );
}
