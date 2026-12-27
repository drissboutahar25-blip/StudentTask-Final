
import { createClient } from "@supabase/supabase-js";

export default async function handler(request) {
  if (request.method !== "GET") {
    return Response.json(
      { error: "Méthode non autorisée" },
      { status: 405 }
    );
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    return Response.json(
      { error: "Configuration serveur manquante" },
      { status: 500 }
    );
  }

  try {
    const supabase = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Erreur database:", error.message);

      return Response.json(
        { error: "Erreur de la base de données" },
        { status: 500 }
      );
    }

    return Response.json({ tasks: data });

  } catch (error) {
    console.error("Erreur serveur:", error);

    return Response.json(
      { error: "Erreur interne du serveur" },
      { status: 500 }
    );
  }
}
