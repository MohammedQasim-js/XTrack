"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { AuthenticatedUserDTO } from "@/lib/supabase/auth";

const WorkspaceUserContext = createContext<AuthenticatedUserDTO | null>(null);

export function WorkspaceUserProvider({
  user,
  children,
}: {
  user: AuthenticatedUserDTO;
  children: ReactNode;
}) {
  return (
    <WorkspaceUserContext.Provider value={user}>
      {children}
    </WorkspaceUserContext.Provider>
  );
}

export function useWorkspaceUser(): AuthenticatedUserDTO {
  const user = useContext(WorkspaceUserContext);
  if (!user) {
    throw new Error(
      "useWorkspaceUser must be used inside WorkspaceUserProvider",
    );
  }
  return user;
}
