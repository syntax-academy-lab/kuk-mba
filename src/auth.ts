import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { MongoDBAdapter } from "@auth/mongodb-adapter";
import { ObjectId } from "mongodb";
import { getDb, getMongoClient, getMongoDbName } from "@/lib/db/mongodb";
import type { UserRole } from "@/types/domain";

function getGoogleCredentials() {
  const clientId =
    process.env.AUTH_GOOGLE_ID?.trim() ||
    process.env.GOOGLE_CLIENT_ID?.trim() ||
    "";
  const clientSecret =
    process.env.AUTH_GOOGLE_SECRET?.trim() ||
    process.env.GOOGLE_CLIENT_SECRET?.trim() ||
    "";
  return { clientId, clientSecret };
}

export function isGoogleOAuthConfigured(): boolean {
  const { clientId, clientSecret } = getGoogleCredentials();
  return (
    Boolean(clientId) &&
    Boolean(clientSecret) &&
    !clientId.includes("your-google-oauth-client-id")
  );
}

export function getAdminEmailSet(): Set<string> {
  const raw = process.env.ADMIN_EMAILS || "";
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

function resolveRoleForEmail(
  email: string | null | undefined,
  existingRole?: string | null
): UserRole {
  const normalized = (email || "").trim().toLowerCase();
  if (normalized && getAdminEmailSet().has(normalized)) {
    return "admin";
  }
  if (existingRole === "admin") {
    return "admin";
  }
  return "student";
}

const { clientId, clientSecret } = getGoogleCredentials();

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: MongoDBAdapter(() => getMongoClient(), {
    databaseName: getMongoDbName(),
  }),
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/signin",
  },
  providers: [
    Google({
      clientId: clientId || "unconfigured-google-client-id",
      clientSecret: clientSecret || "unconfigured-google-client-secret",
    }),
  ],
  callbacks: {
    async signIn({ user }) {
      if (!isGoogleOAuthConfigured()) {
        return false;
      }
      if (!user.email) {
        return false;
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.userId = user.id;
      }
      const email = (user?.email || token.email || "").toLowerCase();

      if (email) {
        try {
          const db = await getDb();
          const usersCol = db.collection("users");
          const filter =
            typeof token.userId === "string" && ObjectId.isValid(token.userId)
              ? { _id: new ObjectId(token.userId) }
              : { email };

          const dbUser = await usersCol.findOne(filter);
          const resolvedRole = resolveRoleForEmail(email, dbUser?.role);
          token.role = resolvedRole;
          if (dbUser?._id) {
            token.userId = dbUser._id.toString();
            if (dbUser.role !== resolvedRole) {
              await usersCol.updateOne(
                { _id: dbUser._id },
                { $set: { role: resolvedRole, updatedAt: new Date() } }
              );
            }
          }
        } catch {
          token.role = resolveRoleForEmail(email, token.role as string | undefined);
        }
      } else {
        token.role = "student";
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id =
          (typeof token.userId === "string" && token.userId) ||
          token.sub ||
          "";
        session.user.role =
          token.role === "admin" ? "admin" : "student";
      }
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      try {
        const db = await getDb();
        const role = resolveRoleForEmail(user.email, undefined);
        const filter =
          user.id && ObjectId.isValid(user.id)
            ? { _id: new ObjectId(user.id) }
            : { email: user.email };
        await db.collection("users").updateOne(filter, {
          $set: {
            role,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });
      } catch {
        // Ignore non-critical metadata enrichment failure on first login
      }
    },
  },
}); 
