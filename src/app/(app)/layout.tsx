import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { WorkspaceSkeleton } from "@/components/workspace/preview-state";
import { getAuthenticatedUserDTO } from "@/lib/supabase/auth";

async function AuthenticatedAppShell({ children }: { children: ReactNode }) {
  await connection();
  const user = await getAuthenticatedUserDTO();
  return <AppShell user={user}>{children}</AppShell>;
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh px-4 py-8 sm:px-6 lg:px-8">
          <WorkspaceSkeleton />
        </div>
      }
    >
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}
