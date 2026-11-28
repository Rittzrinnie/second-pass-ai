import Link from "next/link";
import { FoldCloth } from "@/components/marketing/fold-cloth";
import { HeroDemo } from "@/components/marketing/hero-demo";
import { Immersive } from "@/components/marketing/immersive";
import { LinenCanvas } from "@/components/marketing/linen-canvas";
import { SeverityTag } from "@/components/issue-board";
import { Mark } from "@/components/shell/mark";
import { contrastRatio } from "@/lib/code-check/contrast";
import "./landing.css";

const ratio = (fg: string, bg: string) => `${(contrastRatio(fg, bg) ?? 1).toFixed(2)}:1`;

/** Where each step stands in this beta. Shown on every step, so nothing reads as available when it is not. */
const FLOW: [string, string, "live" | "partial" | "sim" | "plan", string][] = [
  ["Detect", "Automated rules flag barriers with evidence: selector, rule and a screenshot crop.", "live", "Available"],
  ["Explain", "Plain-language impact in English and German, with the WCAG criterion.", "live", "Available"],
  ["Recommend", "A suggested fix, labelled as a template or AI draft.", "live", "Available"],
  ["Preview", "Before and after, where one can be made honestly.", "partial", "Demo shop only"],
  ["Validate", "Re-test a suggestion against the same rule and threshold.", "plan", "Planned"],
  ["Approve", "You see the diff, then approve it or leave it.", "live", "Available"],
  ["Apply", "A pull request on a separate branch, never on the default branch.", "sim", "Simulated"],
  ["Recheck", "Resolved only after the live change is checked again.", "plan", "Planned"],
];

const PERMISSIONS = [
  ["External public website", "Public URL only", "Read-only screening and a report"],
  ["Your own website, evaluation", "URL, no write connection", "The same read-only outcome"],
  ["Your own website, corrections", "Verified domain and a selected repository", "An exact, approved pull request. Never a direct production change"],
  ["Pasted code", "The code you paste", "Checks and corrected code to copy. No repository edits"],
  ["Figma file (planned)", "Read access to a selected file", "Findings and a report. Edits only through an authorized plugin"],
];

export default function LandingPage() {
  const measures = [
    { label: "Price note text", from: ["#AAAAAA", "#FFFFFF"], to: ["#595959", "#FFFFFF"], note: "#AAAAAA → #595959 on white" },
    { label: "Pay now button label", from: ["#FFFFFF", "#F2A93B"], to: ["#FFFFFF", "#8A5A00"], note: "white on #F2A93B → #8A5A00" },
  ].map((row) => ({ ...row, a: contrastRatio(row.from[0], row.from[1]) ?? 1, b: contrastRatio(row.to[0], row.to[1]) ?? 1 }));
  const pos = (value: number) => Math.min(100, (value / 8) * 100);

  return (
    <main className="landing ed">
      <section className="ed" aria-labelledby="hero-h" style={{ overflow: "hidden" }}>
        <div className="drape hero-d">
          <LinenCanvas k="heroDrape" />
        </div>
        <div className="grain" aria-hidden="true" />
        <div className="wrap">
          <header className="nav">
            <Link href="/" className="mark" aria-label="Second Pass home">
              <Mark light />
            </Link>
            <nav aria-label="Main">
              <ul>
                <li>
                  <a href="#product">Product</a>
                </li>
                <li>
                  <a href="#permissions">Integrations</a>
                </li>
                <li>
                  <Link href="/sign-in">Sign in</Link>
                </li>
                <li>
                  <Link className="btn primary" href="/check">
                    Start evaluation
                  </Link>
                </li>
              </ul>
            </nav>
          </header>
          <div className="hero">
            <div className="copy">
              <h1 id="hero-h">Good design deserves a second pass.</h1>
              <p className="lead">Find accessibility problems. See better solutions. Validate improvements.</p>
              <div className="ctas">
                <Link className="btn primary" href="/check">
                  Start evaluation
                </Link>
                <Link className="btn secondary" href="/overview">
                  See the workspace
                </Link>
              </div>
              <p className="fine">
                Automated screening finds only some barriers. It does not confirm WCAG or BFSG conformance and is not legal advice.{" "}
                <a href="#limits">Screening limitations</a> · <Link href="/about">About this screening</Link>
              </p>
            </div>
            <div className="demo-wrap">
              <HeroDemo />
            </div>
          </div>
        </div>
      </section>

      <Immersive />

      <section className="spread evid ed" aria-labelledby="ev-h">
        <div className="wrap grid">
          <div className="txt">
            <h2 className="sp-h" id="ev-h">
              Raw evidence, translated for people.
            </h2>
            <p className="sp-p">
              Scanners speak in selectors and rule IDs. Second Pass keeps that evidence intact and adds what a designer or developer needs: who is
              affected, which criterion applies, and what to change.
            </p>
            <p className="sp-p">Unknown values stay unknown. Nothing is filled in to look complete.</p>
          </div>
          <div className="art" aria-hidden="true">
            <pre className="raw">
              {`{
  "ruleId": "color-contrast",
  "impact": "serious",
  "target": [`}
              <span className="hl">&quot;.price-note&quot;</span>
              {`],
  "data": {
    "fgColor": "#aaaaaa",
    "bgColor": "#ffffff",
    "contrastRatio": `}
              <span className="hl">2.32</span>
              {`,
    "fontSize": "10.5pt (14px)",
    "fontWeight": "normal",
    "expectedContrastRatio": "4.5:1"
  },
  "html": "<p class=\\"price-note\\">Incl. VAT…"
}`}
            </pre>
            <svg className="thread" viewBox="0 0 700 520" preserveAspectRatio="none">
              <path d="M300 80 C420 70 380 190 470 200" fill="none" stroke="#D4A740" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" />
              <circle cx="470" cy="200" r="4" fill="#D4A740" />
            </svg>
            <div className="plain">
              <p style={{ margin: "0 0 8px" }}>
                <SeverityTag severity="serious" /> <span style={{ fontSize: 12, color: "var(--text-muted)" }}>1.4.3 Contrast (Minimum), AA</span>
              </p>
              <h3>Price note text has low contrast</h3>
              <p>People with low vision may miss the delivery and tax notes next to the price.</p>
              <p style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--text)" }}>#AAAAAA on #FFFFFF · {ratio("#AAAAAA", "#FFFFFF")} · needs 4.5:1</p>
              <span className="pill fx">Example finding</span>
            </div>
          </div>
          <p className="sr-only">
            Illustration: a raw scanner result for the selector .price-note with a contrast ratio of 2.32, connected by a gold thread to a
            plain-language finding card that explains the impact.
          </p>
        </div>
      </section>

      <section className="spread foldsp ed" aria-labelledby="fo-h">
        <div className="grain" aria-hidden="true" />
        <div className="wrap grid">
          <div className="txt">
            <h2 className="sp-h" id="fo-h">
              Lift the cloth, and the evidence is underneath.
            </h2>
            <p className="sp-p">Every finding opens on what was measured: the element, the rule, the markup and a crop of the page. Explanation comes second.</p>
            <Link className="btn primary" href="/check">
              Check a page
            </Link>
          </div>
          <div className="art" aria-hidden="true">
            <div className="screen">
              <div className="ev2">
                <div>
                  Price note text · <code>.price-note</code>
                </div>
                <div className="big">
                  <s>{ratio("#AAAAAA", "#FFFFFF")}</s> → {ratio("#595959", "#FFFFFF")}
                </div>
                <div className="pair2">
                  <span>
                    Before{" "}
                    <span className="smp" style={{ color: "#AAAAAA" }}>
                      Incl. VAT, free delivery
                    </span>
                  </span>
                  <span>
                    After{" "}
                    <span className="smp" style={{ color: "#595959" }}>
                      Incl. VAT, free delivery
                    </span>
                  </span>
                </div>
                <div style={{ color: "#8FD19E" }}>Example values · needs 4.5:1</div>
              </div>
            </div>
            <div className="foldcv">
              <FoldCloth />
            </div>
          </div>
          <p className="sr-only">
            Illustration: a sheet of olive linen lies over an example finding. As you scroll, its lower right corner folds back to reveal the
            contrast: 2.32:1 before, 7.00:1 after.
          </p>
        </div>
      </section>

      <section className="spread measure" aria-labelledby="me-h">
        <div className="bandcv" aria-hidden="true">
          <LinenCanvas k="measureBand" />
        </div>
        <div className="grain" aria-hidden="true" />
        <div className="wrap">
          <div className="card2">
            <div>
              <h2 className="sp-h" id="me-h">
                A fix counts only after it is measured again.
              </h2>
              <p className="sp-p">
                Each contrast finding shows the measured ratio and the threshold it has to reach. Re-testing a suggestion before approval is planned.
                Today, run the check again once the change is live.
              </p>
              <p className="sp-p" style={{ fontSize: 14 }}>
                Example values, computed with the WCAG formula.
              </p>
            </div>
            <div>
              <div className="dumb" role="list">
                {measures.map((row) => (
                  <div key={row.label} role="listitem">
                    <div className="lab">
                      <b>{row.label}</b>
                      <span>
                        {row.a.toFixed(2)}:1 → {row.b.toFixed(2)}:1
                      </span>
                    </div>
                    <div className="ln" aria-hidden="true">
                      <div className="axis" />
                      <div className="dseg" style={{ left: `${pos(row.a)}%`, width: `${pos(row.b) - pos(row.a)}%` }} />
                      <div className="thr" style={{ left: `${pos(4.5)}%` }}>
                        <span>4.5:1</span>
                      </div>
                      <div className="pt" style={{ left: `${pos(row.a)}%` }} />
                      <div className="pt to" style={{ left: `${pos(row.b)}%` }} />
                    </div>
                    <div style={{ fontSize: 12, color: "var(--ed-muted)", fontFamily: "var(--mono)" }}>{row.note}</div>
                  </div>
                ))}
              </div>
              <div className="ticks" aria-hidden="true" style={{ marginTop: 12 }}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((tick) => (
                  <span key={tick}>{tick}:1</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="spread perm ed" id="permissions" aria-labelledby="pe-h">
        <div className="wrap grid">
          <div className="txt">
            <h2 className="sp-h" id="pe-h">
              Second Pass touches only what you allow.
            </h2>
            <p className="sp-p">
              Read-only is the default. Signing in is separate from connecting GitHub, and each change is approved on its own, for the exact version
              you saw.
            </p>
            <Link className="btn secondary" href="/check">
              Start evaluation
            </Link>
          </div>
          <div className="tbl" style={{ overflowX: "auto" }}>
            <table className="mx">
              <caption>What each kind of check needs, and what it may do</caption>
              <thead>
                <tr>
                  <th scope="col">Asset and intent</th>
                  <th scope="col">Access needed</th>
                  <th scope="col">What can happen</th>
                </tr>
              </thead>
              <tbody>
                {PERMISSIONS.map((row) => (
                  <tr key={row[0]}>
                    <th scope="row">{row[0]}</th>
                    <td>{row[1]}</td>
                    <td>{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 12 }}>
              Figma checks are planned. Pull requests are simulated until a GitHub App is connected to your site.
            </p>
          </div>
        </div>
      </section>

      <section className="flow ed" id="product" aria-labelledby="flow-h">
        <div className="wrap">
          <h2 className="sp-h" id="flow-h" style={{ maxWidth: "14em" }}>
            Eight steps, and the last one is checking again.
          </h2>
          <p style={{ color: "var(--text-muted)", maxWidth: "40em", margin: 0 }}>
            Read-only evaluations stop before Apply. Nothing is written to a site or repository without an exact diff, your approval and server-side
            authorization.
          </p>
          <ol>
            {FLOW.map(([step, text, state, status]) => (
              <li key={step}>
                <span className={`stp ${state}`}>{status}</span>
                <b>{step}</b>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lim ed" id="limits" aria-labelledby="lim-h">
        <div className="wrap grid">
          <div className="a">
            <h2 className="sp-h" id="lim-h">
              What screening can and cannot tell you.
            </h2>
            <p style={{ color: "var(--text-muted)" }}>Automated checks find a share of barriers. The rest needs people.</p>
          </div>
          <div className="b">
            <ul>
              <li>Results do not confirm WCAG or BFSG conformance and are not legal advice.</li>
              <li>A contrast check tests contrast only, not the whole page.</li>
              <li>Alt text quality and untested keyboard paths always need manual review.</li>
              <li>Public sites are evaluated read-only, without any provider connection.</li>
              <li>Scan results and reports are kept for 30 days, then deleted. Download a report to keep a copy.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="close ed" aria-labelledby="cl-h">
        <div className="grain" aria-hidden="true" />
        <div className="wrap">
          <h2 className="sp-h" id="cl-h">
            Give your next release a second pass.
          </h2>
          <div className="ctas">
            <Link className="btn primary" href="/check">
              Start evaluation
            </Link>
            <Link className="btn secondary" href="/sign-in">
              Sign in
            </Link>
          </div>
        </div>
        <div className="drape">
          <LinenCanvas k="closeBand" />
        </div>
      </section>

      <footer className="site">
        <div className="wrap">
          <span className="mark">
            <Mark light />
          </span>
          <span>© 2026 Second Pass · Beta</span>
          <span style={{ display: "flex", gap: 16 }}>
            <a href="#limits">Limitations</a>
            <Link href="/about">About this screening</Link>
          </span>
        </div>
      </footer>
    </main>
  );
}
