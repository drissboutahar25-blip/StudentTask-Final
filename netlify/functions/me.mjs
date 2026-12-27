
import { isLoggedIn } from "../lib/auth.mjs";

export default async function handler(request) {
  return Response.json(
    { authenticated: isLoggedIn(request) },
    {
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}
