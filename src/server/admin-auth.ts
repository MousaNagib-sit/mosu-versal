import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const loginSchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(200),
});

export const adminLogin = createServerFn({ method: "POST" })
  .validator((input: unknown) => loginSchema.parse(input))
  .handler(async ({ data }) => {
    const { env } = await import("@/lib/env.server");
    const { DEFAULT_ADMIN_USER, issueAdminToken, verifyCredentials } = await import(
      "./admin-auth.server"
    );
    if (!verifyCredentials(data.username, data.password)) {
      return { ok: false as const, error: "invalid_credentials" as const };
    }
    const username = env("ADMIN_USERNAME") || DEFAULT_ADMIN_USER;
    const token = issueAdminToken(username);
    return { ok: true as const, token, username };
  });

export const adminVerify = createServerFn({ method: "POST" })
  .validator((input: { token?: string }) => ({
    token: typeof input?.token === "string" ? input.token : "",
  }))
  .handler(async ({ data }) => {
    const { verifyAdminToken } = await import("./admin-auth.server");
    const verified = verifyAdminToken(data.token);
    if (!verified) return { ok: false as const };
    return { ok: true as const, username: verified.username };
  });
