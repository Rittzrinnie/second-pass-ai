import type { Metadata } from "next";
import { DISCLAIMER_DE, DISCLAIMER_EN } from "@/lib/disclaimer";

export const metadata: Metadata = { title: "About this screening" };

export default function AboutPage() {
  return (
    <main>
      <h1>About this screening</h1>
      <p lang="en">{DISCLAIMER_EN}</p>
      <p lang="de">{DISCLAIMER_DE}</p>
      <h2>What the tool does</h2>
      <p>
        Second Pass opens a page in a headless browser and runs axe-core. It also checks patterns axe-core 4.14 does not report on its own: focus outlines removed with no visible replacement, empty alt text on images that look like content, placeholder-only fields (axe treats a placeholder as a label), a clickable element with no keyboard access, and error text that is not tied to a field.
      </p>
      <p>
        Each finding can be explained in English and German, including who is affected and why it matters under the Barrierefreiheitsstärkungsgesetz (BFSG), the German law that implements the European Accessibility Act. A fix is only a proposal until someone presses Approve. Approved fixes are collected into a pull request. The tool never pushes to the base branch and never edits the live demo shop in place.
      </p>
      <h2>What it does not do</h2>
      <p>
        It does not decide whether a service conforms to the BFSG or the European Accessibility Act. It does not replace manual testing with a keyboard, a screen reader, or zoom. Automated checks find only part of all issues.
      </p>
    </main>
  );
}
