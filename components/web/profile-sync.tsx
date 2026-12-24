"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useRef } from "react";

import { api } from "@/convex/_generated/api";

export function ProfileSync() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const profile = useQuery(
    api.users.getCurrentProfile,
    isAuthenticated
      ? {}
      : "skip",
  );
  const syncProfile = useMutation(api.users.syncCurrentUserProfile);
  const syncedRef = useRef(false);

  useEffect(() => {
    if (isLoading || !isAuthenticated) {
      syncedRef.current = false;
      return;
    }

    if (profile && !profile.isSynced && !syncedRef.current) {
      syncedRef.current = true;
      void syncProfile().catch(() => {
        syncedRef.current = false;
      });
    }
  }, [
    isAuthenticated,
    isLoading,
    profile,
    syncProfile,
  ]);

  return null;
}
