import { Suspense } from "react";
import type { Metadata } from "next";
import { getActiveAdminSession } from "@/lib/portal/admin-auth";
import AdminDashboardClient from "@/components/domain-specific/admin/admin-dashboard-client";

export const metadata: Metadata = {
  title: "Admin Console | CMwithRamal",
  description: "Restricted student and RBAC administration portal.",
  robots: {
    index: false,
    follow: false,
  },
};

async function AdminSessionGate() {
  const initialAdmin = await getActiveAdminSession();
  return <AdminDashboardClient initialAdmin={initialAdmin} />;
}

function AdminSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface-alt" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface-alt" />
        <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface-alt" />
        <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface-alt" />
        <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface-alt" />
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <div className="bg-surface">
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <Suspense fallback={<AdminSkeleton />}>
          <AdminSessionGate />
        </Suspense>
      </section>
    </div>
  );
}
