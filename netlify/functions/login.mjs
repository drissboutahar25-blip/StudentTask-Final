
import {
  checkPassword,
  createSessionCookie
} from "../lib/auth.mjs";

// Protection contre les tentatives répétées.
// Maximum 5 requêtes par minute et par IP
// sur Netlify après déploiement.
export const config = {
  path: "/.netlify/functions/login",
  rateLimit: {
    windowLimit: 5,
    windowSize: 60,
    aggregateBy: ["ip"]
  }
};

function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

export default async function handler(request) {
  if (request.method !== "POST") {
    return json(
      { error: "Méthode non autorisée" },
      405
    );
  }

  // Vérifier l'origine de la requête
  const origin = request.headers.get("origin");

  const expectedOrigin = process.env.APP_ORIGIN;

  if (!expectedOrigin) {
    return json(
      { error: "APP_ORIGIN non configuré" },
      500
    );
  }

  if (origin && origin !== expectedOrigin) {
    return json(
      { error: "Origine non autorisée" },
      403
    );
  }

  // Vérifier les variables secrètes
  if (
    !process.env.APP_PASSWORD ||
    !process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 32
  ) {
    return json(
      { error: "Configuration serveur manquante" },
      500
    );
  }

  const contentType =
    request.headers.get("content-type") || "";

  if (!contentType.toLowerCase().startsWith("application/json")) {
    return json(
      { error: "JSON requis" },
      415
    );
  }

  // Lire la requête
  let body;

  try {
    body = await request.json();
  } catch {
    return json(
      { error: "JSON invalide" },
      400
    );
  }

  if (
    typeof body?.password !== "string" ||
    body.password.length > 256
  ) {
    return json(
      { error: "Mot de passe invalide" },
      400
    );
  }

  // Vérifier le mot de passe
  if (!checkPassword(body.password)) {
    return json(
      { error: "Mot de passe incorrect" },
      401
    );
  }

  // Créer une session sécurisée
  const cookie = createSessionCookie(request);

  return json(
    { message: "Connexion réussie" },
    200,
    {
      "Set-Cookie": cookie
    }
  );
}
