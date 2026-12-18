import { Store } from "@tanstack/store";
import { useSyncExternalStore } from "react";

import { client } from "@/orpc/client";

export type ActiveUserProfile = {
  discordUsername: string | null;
  discordId: string | null;
  avatarUrl: string | null;
  guildNickname: string | null;
  guildAvatarUrl: string | null;
  guildRoles: string[] | null;
  urlStub: string | null;
  /** Whether the viewer is in the Discord guild — the switch between a
      member's guild face and global face everywhere (`useMemberViewer`). */
  inGuild: boolean;
  /** The directory's open-to-work flag. Mirrored here so the header's quick
      toggle can render it without a profile query — see
      `useAvailabilityToggle`, which is the only thing that writes it. */
  availableForWork: boolean;
  isStaff: boolean;
  isAdmin: boolean;
};

type ActiveUserState = {
  profile: ActiveUserProfile | null;
  isPending: boolean;
};

const INITIAL: ActiveUserState = { profile: null, isPending: false };

export const activeUserStore = new Store<ActiveUserState>(INITIAL);

const subscribe = (onChange: () => void) => activeUserStore.subscribe(onChange);
const getSnapshot = () => activeUserStore.state;
const getServerSnapshot = () => INITIAL;

/** The viewer's profile for rendering, hydration-safe like `useAuthState`. */
export function useActiveUser(): ActiveUserState;
export function useActiveUser<T>(select: (state: ActiveUserState) => T): T;
export function useActiveUser<T>(select?: (state: ActiveUserState) => T): ActiveUserState | T {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return select ? select(state) : state;
}

export async function fetchActiveUserProfile() {
  activeUserStore.setState((s) => ({ ...s, isPending: true }));
  try {
    const data = await client.getMyProfile({});
    activeUserStore.setState((s) => ({
      ...s,
      profile: data?.profile
        ? {
            discordUsername: data.profile.discordUsername,
            discordId: data.profile.discordId,
            avatarUrl: data.profile.avatarUrl,
            guildNickname: data.profile.guildNickname,
            guildAvatarUrl: data.profile.guildAvatarUrl,
            guildRoles: data.profile.guildRoles,
            urlStub: data.urlStub,
            inGuild: data.inGuild,
            availableForWork: data.profile.availableForWork ?? false,
            isStaff: data.isStaff,
            isAdmin: data.isAdmin,
          }
        : null,
      isPending: false,
    }));
  } catch {
    activeUserStore.setState((s) => ({ ...s, profile: null, isPending: false }));
  }
}

export function clearActiveUserProfile() {
  activeUserStore.setState((s) => ({ ...s, profile: null, isPending: false }));
}

export function updateActiveUserProfile(updates: Partial<ActiveUserProfile>) {
  activeUserStore.setState((s) => ({
    ...s,
    profile: s.profile ? { ...s.profile, ...updates } : null,
  }));
}
