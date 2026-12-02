import type { NextAuthConfig } from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { withBasePath } from "@/lib/basePath";

export const authConfig = {
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AZURE_AD_CLIENT_ID!,
      clientSecret: process.env.AZURE_AD_CLIENT_SECRET!,
      issuer: `https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID!}/v2.0`,
      // offline_access requests a refresh_token so the short-lived Graph
      // access token can be renewed instead of silently expiring mid-session.
      authorization: {
        params: { scope: "openid profile email offline_access User.Read" },
      },
    }),
  ],
  session: { strategy: "jwt" },
  // Auth.js builds its own URLs and does not know about Next.js basePath, so
  // its route prefix and pages must carry the "/chronos" prefix explicitly.
  // Setting basePath here also makes AUTH_URL's path irrelevant.
  basePath: withBasePath("/api/auth"),
  pages: {
    signIn: withBasePath("/login"),
    error: withBasePath("/login"),
  },
  callbacks: {},
} satisfies NextAuthConfig;
