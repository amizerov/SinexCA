import type { Metadata } from "next";
import { MarketDashboard } from "@/components/market/MarketDashboard";
import { pageMetadata } from "@/lib/content/seo";
import { SITE_TITLE, SITE_DESCRIPTION } from "@/lib/content/site";
import { pairLinkTitle, parsePairLink } from "@/lib/market/pair-link";

export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const query = Object.entries(await searchParams).filter((entry): entry is [string, string] => typeof entry[1] === "string");
  const metadata = pageMetadata(SITE_TITLE, SITE_DESCRIPTION, "/"), link = parsePairLink(new URLSearchParams(query));
  if (!link) return metadata;
  const title = `${pairLinkTitle(link)} — Sinex`, url = `/?${new URLSearchParams(query)}`;
  return { ...metadata, openGraph: { ...metadata.openGraph, title, url }, twitter: { ...metadata.twitter, title } };
}

export default function Page() {
  return <MarketDashboard />;
}
