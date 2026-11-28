import type { Metadata } from "next";
import { ShopFrame } from "@/components/shop-frame";

export const metadata: Metadata = { title: "Lindenmarkt fake shop" };

export default async function LindenmarktPage({
  searchParams,
}: {
  searchParams: Promise<{ paid?: string }>;
}) {
  const params = await searchParams;
  return <ShopFrame variant="broken" paid={params.paid === "1"} />;
}
