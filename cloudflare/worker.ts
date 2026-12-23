/**
 * The only code Cloudflare runs for focusrealm.org. Every page is a plain file
 * served for free; this handles the contact form and the health check, with the
 * same code as before.
 */
import { GET } from "../app/api/health/route";
import { POST } from "../app/api/lead/route";

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } };

const refuse = (allow: string) => new Response(null, { status: 405, headers: { allow } });

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/health") return request.method === "GET" ? GET() : refuse("GET");
    if (pathname !== "/api/lead") return env.ASSETS.fetch(request);
    if (request.method !== "POST") return refuse("POST");

    // The rate limit counts by the address Cloudflare saw, not one the visitor claims.
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-for", request.headers.get("cf-connecting-ip") ?? "unknown");
    headers.delete("x-forwarded-host");
    return POST(new Request(request, { headers }));
  },
};

export default worker;
