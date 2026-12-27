
import {
  checkPassword,
  createSessionCookie
} from "../lib/auth.mjs";

export default async function handler(request) {
  if (request.method !== "POST") {
    return Response.json(
      { error: "Méthode non autorisée" },
      { status: 405 }
    );
  }

  const origin = request.headers.get("origin");

  if (origin && origin !== new URL(request.url).origin) {
    return Response.json(
      { error: "Origine non autorisée" },
      { status: 403 }
    );
  }

  if (!(request.headers.get("content-type") || "")
      .toLowerCase().startsWith("application/json")) {
    return Response.json(
      { error: "JSON requis" },
      { status: 415 }
    );
  }

  if (!process.env.APP_PASSWORD ||
      !process.env.SESSION_SECRET ||
      process.env.SESSION_SECRET.length < 32) {
    return Response.json(
      { error: "Configuration manquante" },
      { status: 500 }
    );
  }

  let body;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "JSON invalide" },
      { status: 400 }
    );
  }

  if (!checkPassword(body?.password)) {
    return Response.json(
      { error: "Mot de passe incorrect" },
      { status: 401 }
    );
  }

  return Response.json(
    { message: "Connexion réussie" },
    {
      headers: {
        "Set-Cookie": createSessionCookie(request),
        "Cache-Control": "no-store"
      }
    }
  );
}
