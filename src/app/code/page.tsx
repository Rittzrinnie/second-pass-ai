import type { Metadata } from "next";
import { CodeEditor } from "@/components/code-editor";
import { DISCLAIMER_EN } from "@/lib/disclaimer";

export const metadata: Metadata = { title: "Code check" };

export default function CodePage() {
  return (
    <main>
      <h1>Code check</h1>
      <p>Check JSX, HTML, or CSS while you write it. The sample below is a typical generated checkout. {DISCLAIMER_EN}</p>
      <CodeEditor />
    </main>
  );
}
