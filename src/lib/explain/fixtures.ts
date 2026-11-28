import type { Explanation, PlainText } from "@/lib/types";

const bfsgEn =
  "The Barrierefreiheitsstärkungsgesetz (BFSG) is Germany's law implementing the European Accessibility Act. From 28 June 2025 it covers consumer services such as online shops. A shopper who cannot complete checkout is excluded from the service. This is an explanation of why the barrier matters, not a legal opinion or a conformity decision.";

const bfsgDe =
  "Das Barrierefreiheitsstärkungsgesetz (BFSG) setzt den European Accessibility Act in Deutschland um. Seit dem 28. Juni 2025 gilt es für Verbraucherdienste wie Onlineshops. Wer den Checkout nicht abschließen kann, ist vom Angebot ausgeschlossen. Das ist eine Erklärung, keine Rechtsberatung und keine Konformitätsentscheidung.";

function entry(en: PlainText, de: PlainText): Explanation {
  return { en, de, origin: "fixture" };
}

const FIXTURES: Record<string, Explanation> = {
  "clickable-no-keyboard": entry(
    {
      what: "Pay is a clickable div, not a button. It has no role, so it is not announced as a button, and it is not in the tab order.",
      who: "People who use a keyboard, switch, or screen reader cannot move to Pay or activate it. Anyone who does not use a mouse or touchscreen is blocked at the last step of the shop.",
      why: bfsgEn,
    },
    {
      what: "Pay ist ein klickbares div und kein Button. Es hat keine Rolle, wird nicht als Schaltfläche angesagt und ist nicht in der Tab-Reihenfolge.",
      who: "Menschen, die mit Tastatur, Schalter oder Screenreader arbeiten, erreichen Pay nicht und können es nicht auslösen. Wer keine Maus oder keinen Touchscreen benutzt, bleibt am letzten Schritt des Shops hängen.",
      why: bfsgDe,
    },
  ),
  "color-contrast": entry(
    {
      what: "Text does not have enough contrast with its background for WCAG 2.2 AA (4.5:1 for normal text).",
      who: "People with low vision, people in bright light, and anyone who cannot distinguish similar grays may not see the text.",
      why: bfsgEn,
    },
    {
      what: "Der Text hat nicht genug Kontrast zum Hintergrund für WCAG 2.2 AA (4,5:1 bei normalem Text).",
      who: "Menschen mit Sehbehinderung, bei hellem Licht oder wenn Grautöne schwer zu unterscheiden sind, erkennen den Text möglicherweise nicht.",
      why: bfsgDe,
    },
  ),
  "color-contrast-pay": entry(
    {
      what: "The Pay label is gray on gray. The contrast is about 1.5:1, below the 4.5:1 required for this text.",
      who: "People with low vision can miss the control entirely, even if they can reach it. The control that takes payment is the one that disappears.",
      why: bfsgEn,
    },
    {
      what: "Die Beschriftung Pay ist grau auf grau. Der Kontrast liegt bei etwa 1,5:1 und damit unter den erforderlichen 4,5:1.",
      who: "Menschen mit Sehbehinderung übersehen die Schaltfläche leicht, selbst wenn sie sie erreichen könnten. Ausgerechnet die Schaltfläche, die die Zahlung auslöst, verschwindet.",
      why: bfsgDe,
    },
  ),
  label: entry(
    {
      what: "The field has placeholder text and no label. The placeholder disappears while typing and is not a reliable accessible name.",
      who: "Screen reader users may hear an unlabeled edit field. People with memory or attention difficulties lose the hint as soon as they type. Voice input users may not know what the field is for.",
      why: bfsgEn,
    },
    {
      what: "Das Feld hat nur einen Platzhalter und keine Beschriftung. Der Platzhalter verschwindet beim Tippen und ist kein verlässlicher zugänglicher Name.",
      who: "Screenreader-Nutzerinnen und -Nutzer hören oft nur ein unbeschriftetes Eingabefeld. Wer sich den Hinweis nicht merken kann, verliert ihn beim ersten Zeichen. Auch Spracheingabe braucht einen erkennbaren Zweck.",
      why: bfsgDe,
    },
  ),
  "meaningful-empty-alt": entry(
    {
      what: "The product photo has an empty alt attribute, so assistive technology skips it as decorative. It is the picture of the item being purchased.",
      who: "People who cannot see the image do not learn what the jar looks like or that the photo is the product. A shopper deciding whether to buy is missing the description of the goods.",
      why: bfsgEn,
    },
    {
      what: "Das Produktfoto hat ein leeres alt-Attribut. Hilfsmittel behandeln es deshalb als dekorativ. Es zeigt aber die Ware, die gekauft werden soll.",
      who: "Wer das Bild nicht sieht, erfährt nicht, was auf dem Foto ist. Beim Entscheiden für oder gegen den Kauf fehlt die Beschreibung der Ware.",
      why: bfsgDe,
    },
  ),
  "error-not-associated": entry(
    {
      what: "The error is visible next to the field, but the field does not reference it. Nothing programmatic ties the message to the input.",
      who: "Screen reader users may not hear the error when they land on the field. People who zoom in can lose the message if it is outside the magnified area and not read with the control.",
      why: bfsgEn,
    },
    {
      what: "Die Fehlermeldung steht sichtbar neben dem Feld, aber das Feld verweist nicht darauf. Nichts verknüpft die Meldung programmatisch mit der Eingabe.",
      who: "Screenreader-Nutzerinnen und -Nutzer hören den Fehler oft nicht, wenn sie das Feld erreichen. Wer stark vergrößert, kann die Meldung aus dem Blick verlieren, wenn sie nicht mit dem Feld ausgegeben wird.",
      why: bfsgDe,
    },
  ),
  "focus-outline-removed": entry(
    {
      what: "The checkout stylesheet sets outline to none on focus and does not replace it with another visible indicator such as a solid outline or a high-contrast shadow.",
      who: "Keyboard users cannot see which field or control is active. They can get lost in the form and activate the wrong control.",
      why: `${bfsgEn} WCAG 2.4.7 Focus Visible is a Level AA requirement and part of what the BFSG expects of a web shop.`,
    },
    {
      what: "Das Stylesheet des Checkouts setzt den Fokusrahmen auf none und ersetzt ihn nicht durch ein anderes sichtbares Zeichen, etwa eine durchgezogene Linie oder einen kontrastreichen Schatten.",
      who: "Wer mit der Tastatur arbeitet, sieht nicht, welches Feld aktiv ist. Man verliert die Orientierung und löst leicht das falsche Element aus.",
      why: `${bfsgDe} WCAG 2.4.7 Sichtbarer Fokus ist eine Anforderung der Stufe AA und gehört zu dem, was das BFSG von einem Webshop erwartet.`,
    },
  ),
};

export function fixtureExplanation(finding: {
  ruleId: string;
  help: string;
  description: string;
  html: string;
}): Explanation {
  if (finding.ruleId === "color-contrast" && /class="pay"|class=.pay|>Pay</i.test(finding.html)) {
    return FIXTURES["color-contrast-pay"];
  }
  if (finding.ruleId === "placeholder-only-label") return FIXTURES.label;
  const specific = FIXTURES[finding.ruleId];
  if (specific) return specific;
  return entry(
    {
      what: finding.help || finding.description || "An automated check found a barrier.",
      who: "People who use a keyboard, a screen reader, magnification, or who need stronger contrast are the groups this kind of barrier usually affects.",
      why: bfsgEn,
    },
    {
      what: finding.help || finding.description || "Eine automatische Prüfung hat eine Barriere gefunden.",
      who: "Menschen, die Tastatur, Screenreader oder Vergrößerung nutzen oder stärkeren Kontrast brauchen, sind von dieser Art Barriere meist betroffen.",
      why: bfsgDe,
    },
  );
}
