import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SwaggerDocsClient from "@/components/api-docs/SwaggerDocsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "API Docs (Dev)",
  description: "Interactive Supabase PostgREST and RPC API Explorer for local development.",
  robots: { index: false, follow: false },
};

export default function ApiDocsPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <SwaggerDocsClient />;
}

