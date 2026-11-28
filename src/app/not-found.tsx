import Link from "next/link";

export default function NotFound() {
  return (
    <main>
      <h1>Page not found</h1>
      <p>That address is not part of Second Pass.</p>
      <p>
        <Link href="/">Back to the scanner</Link>
      </p>
    </main>
  );
}
