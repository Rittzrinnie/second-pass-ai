/**
 * Product disclaimer, wording from the legal review of 28 Nov 2026 (review guidance, not legal
 * advice). Show it next to every scan result and report, and in the PDF. Do not shorten it.
 */
export const DISCLAIMER_DE =
  "Second Pass prüft Webseiten automatisiert auf häufige Barrieren nach WCAG 2.1 AA / EN 301 549. Automatisierte Tests erkennen nur einen Teil möglicher Barrieren; viele Kriterien erfordern eine manuelle Prüfung. Ein Ergebnis ohne Befund bedeutet nicht, dass Ihr Angebot barrierefrei oder BFSG-/EAA-konform ist. Second Pass zertifiziert keine Konformität und ersetzt keine Rechtsberatung. Die Verantwortung für die Einhaltung des BFSG liegt bei Ihnen als Wirtschaftsakteur.";

export const DISCLAIMER_EN =
  "Second Pass automatically screens web pages for common barriers based on WCAG 2.1 AA / EN 301 549. Automated tests detect only some accessibility issues; many criteria require manual review. A result with no findings does not mean your service is accessible or conforms to the BFSG or the EAA. Second Pass does not certify conformance and is not legal advice. You remain responsible for complying with the BFSG.";

export const DISCLAIMER_HEADING = "About this result · Hinweis zu diesem Ergebnis";

/**
 * Positive claims the product must never make in its own copy (UWG). The disclaimer above
 * mentions some of these words only to deny them, so it is exempt from the copy check.
 */
export const AVOID_PHRASES = [
  "bfsg-konform",
  "eaa-compliant",
  "wcag-konform",
  "100 % barrierefrei",
  "100% barrierefrei",
  "macht ihre website barrierefrei",
  "zertifiziert",
  "certified",
  "certificate",
  "rechtssicher",
  "abmahnsicher",
  "haftungsfrei",
  "garantiert",
  "guaranteed",
  "schützt vor bußgeldern",
  "one-click compliance",
  "ersetzt den anwalt",
  "bfsg-compliant",
  "fully compliant",
];
