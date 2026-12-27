
export default async function handler(request) {
  if (request.method !== "POST") {
    return Response.json(
      { error: "Méthode non autorisée" },
      { status: 405 }
    );
  }

  const origin = request.headers.get("origin");
  const expected = process.env.APP_ORIGIN;

  if (!expected || origin !== expected) {
    return Response.json(
      { error: "Origine non autorisée" },
      { status: 403 }
    );
  }

  const secure = expected.startsWith("https://")
    ? "; Secure"
    : "";

  return Response.json(
    { message: "Déconnexion réussie" },
    {
      headers: {
        "Set-Cookie":
          "studenttask_session=; HttpOnly; " +
          "Path=/; SameSite=Strict; Max-Age=0" + secure,
        "Cache-Control": "no-store"
      }
    }
  );
}
