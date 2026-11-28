import type { Metadata } from "next";
import { ShopFrame } from "@/components/shop-frame";

export const metadata: Metadata = { title: "Lindenmarkt fixed fake shop" };

export default async function LindenmarktFixedPage({
  searchParams,
}: {
  searchParams: Promise<{ paid?: string }>;
}) {
  const params = await searchParams;
  return <ShopFrame variant="fixed" paid={params.paid === "1"} />;
}
