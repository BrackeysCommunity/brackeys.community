import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { account, developerProfiles, user } from "@/db/schema";
import type { DiscordGuildMember } from "@/lib/discord";
import { syncDiscordProfile } from "@/lib/guild-sync";
import { seedUser, type TestDb } from "@/test/db";

vi.mock("@/db", async () => {
  const { createTestDb } = await import("@/test/db");
  return { db: await createTestDb() } as unknown as typeof import("@/db");
});

const botMember = vi.hoisted(() => ({ value: null as DiscordGuildMember | null }));
vi.mock("@/lib/discord", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/discord")>()),
  fetchGuildMemberAsBot: async () => botMember.value,
  fetchBoostingSince: async () => undefined,
}));
vi.mock("@/lib/oauth-token", () => ({ freshOAuthToken: async () => null }));

let db: TestDb;

function member(nick: string | null): DiscordGuildMember {
  return {
    avatar: null,
    nick,
    roles: [],
    joined_at: "2019-01-01T00:00:00.000Z",
    bio: null,
    pending: false,
    flags: 0,
  };
}

async function storedNickname(): Promise<string | null> {
  const [row] = await db
    .select({ guildNickname: developerProfiles.guildNickname })
    .from(developerProfiles)
    .where(eq(developerProfiles.id, "member"));
  return row!.guildNickname;
}

beforeEach(async () => {
  ({ db } = (await import("@/db")) as unknown as { db: TestDb });
  await db.delete(account);
  await db.delete(developerProfiles);
  await db.delete(user);

  await seedUser(db, "member", { guildNickname: "Old Nick" });
  const now = new Date();
  await db.insert(account).values({
    id: "acct-member",
    accountId: "discord-member",
    providerId: "discord",
    userId: "member",
    createdAt: now,
    updatedAt: now,
  });
});

describe("syncDiscordProfile guild nickname", () => {
  it("stores a new nickname", async () => {
    botMember.value = member("New Nick");
    await syncDiscordProfile("member");
    expect(await storedNickname()).toBe("New Nick");
  });

  it("clears the nickname once the member has removed it", async () => {
    botMember.value = member(null);
    await syncDiscordProfile("member");
    expect(await storedNickname()).toBeNull();
  });

  it("keeps the stored nickname when Discord could not be read", async () => {
    botMember.value = null;
    await syncDiscordProfile("member");
    expect(await storedNickname()).toBe("Old Nick");
  });
});
