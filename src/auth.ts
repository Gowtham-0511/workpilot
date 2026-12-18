import NextAuth, { type DefaultSession } from "next-auth";
import { authConfig } from "./auth.config";
import { prisma } from "@/lib/prisma";
import { refreshMicrosoftAccessToken } from "@/lib/auth/refreshMicrosoftAccessToken";
import { createCachedTokenRefresher } from "@/lib/auth/cachedTokenRefresh";

declare module "@auth/core/jwt" {
  interface JWT {
    workpilotUserId?: string;
    accessToken?: string;
    refreshToken?: string;
    accessTokenExpires?: number;
    error?: "RefreshAccessTokenError";
  }
}

declare module "next-auth" {
  interface Session {
    accessToken?: string;
    user: {
      id: string;
    } & DefaultSession["user"];
  }
}

// Shared across requests: see cachedTokenRefresh.ts for why the memo is needed.
const refreshMicrosoftTokenCached = createCachedTokenRefresher((refreshToken) =>
  refreshMicrosoftAccessToken(refreshToken, {
    tenantId: process.env.AZURE_AD_TENANT_ID!,
    clientId: process.env.AZURE_AD_CLIENT_ID!,
    clientSecret: process.env.AZURE_AD_CLIENT_SECRET!,
  })
);

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ profile }) {
      const email = (
        (profile?.email as string | undefined) ??
        (profile?.preferred_username as string | undefined) ??
        ""
      ).toLowerCase();

      if (!email) return false;

      const user = await prisma.user.findUnique({
        where: { email, isActive: true, status: { notIn: ["INACTIVE", "TERMINATED"] } },
        select: { id: true },
      });

      // Reject sign-in if the email is not registered in Workpilot
      return !!user;
    },

    async jwt({ token, account, profile }) {
      if (account) {
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.accessTokenExpires = account.expires_at
          ? account.expires_at * 1000
          : undefined;
      }
      if (account && profile) {
        const email = (
          (profile.email as string | undefined) ??
          (profile.preferred_username as string | undefined) ??
          ""
        ).toLowerCase();

        const entraObjectId = profile.sub as string | undefined;

        const user = await prisma.user.findUnique({
          where: { email },
          select: { id: true, entraObjectId: true },
        });

        if (user) {
          token.workpilotUserId = user.id;

          // Sync entraObjectId if not yet stored
          if (entraObjectId && !user.entraObjectId) {
            await prisma.user.update({
              where: { id: user.id },
              data: { entraObjectId },
            });
          }
        }
      }

      // Access token still valid (or its expiry is unknown) — nothing to do.
      if (!token.accessTokenExpires || Date.now() < token.accessTokenExpires) {
        return token;
      }

      // Expired with no refresh token available — surface the error so
      // callers relying on session.accessToken (e.g. the profile photo
      // route) can treat it as absent rather than sending a stale token.
      if (!token.refreshToken) {
        token.accessToken = undefined;
        token.error = "RefreshAccessTokenError";
        return token;
      }

      try {
        const refreshed = await refreshMicrosoftTokenCached(token.refreshToken);

        token.accessToken = refreshed.accessToken;
        token.refreshToken = refreshed.refreshToken;
        token.accessTokenExpires = refreshed.accessTokenExpires;
        delete token.error;
      } catch (error) {
        console.error("Failed to refresh Microsoft access token:", error);
        token.accessToken = undefined;
        token.error = "RefreshAccessTokenError";
      }

      return token;
    },

    async session({ session, token }) {
      if (!token.workpilotUserId) {
        throw new Error("workpilotUserId missing from JWT — session is invalid");
      }
      session.user.id = token.workpilotUserId;
      session.accessToken = token.accessToken;
      return session;
    },
  },
});
