import NextAuth, { type DefaultSession } from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { prisma } from "@/lib/prisma";

declare module "@auth/core/jwt" {
  interface JWT {
    workpilotUserId?: string;
  }
}

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AZURE_AD_CLIENT_ID!,
      clientSecret: process.env.AZURE_AD_CLIENT_SECRET!,
      issuer: `https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID!}/v2.0/`,
    }),
  ],
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ profile }) {
      const email = (
        (profile?.email as string | undefined) ??
        (profile?.preferred_username as string | undefined) ??
        ""
      ).toLowerCase();

      if (!email) return false;

      const user = await prisma.user.findUnique({
        where: { email },
        select: { id: true },
      });

      // Reject sign-in if the email is not registered in Workpilot
      return !!user;
    },

    async jwt({ token, account, profile }) {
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

      return token;
    },

    async session({ session, token }) {
      if (!token.workpilotUserId) {
        throw new Error("workpilotUserId missing from JWT — session is invalid");
      }
      session.user.id = token.workpilotUserId;
      return session;
    },
  },
});
