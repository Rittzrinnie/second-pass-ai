import "next-auth";

declare module "next-auth" {
  interface Session {
    workspaceId?: string;
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}
