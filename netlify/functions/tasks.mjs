
import { createClient } from "@supabase/supabase-js";
import { isLoggedIn } from "../lib/auth.mjs";

const priorities = ["Haute", "Moyenne", "Basse"];
const statuses = ["À faire", "En cours", "Terminée"];

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store"
    }
  });
}

function validId(id) {
  return typeof id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

function validateTask(body) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return { error: "Données invalides" };
  }

  const titre = body.titre;
  const description = body.description ?? "";
  const priorite = body.priorite ?? "Moyenne";
  const statut = body.statut ?? "À faire";
  const date_limite = body.date_limite || null;

  if (
    typeof titre !== "string" ||
    !titre.trim() ||
    titre.trim().length > 150
  ) {
    return { error: "Titre invalide" };
  }

  if (
    typeof description !== "string" ||
    description.length > 5000
  ) {
    return { error: "Description invalide" };
  }

  if (!priorities.includes(priorite)) {
    return { error: "Priorité invalide" };
  }

  if (!statuses.includes(statut)) {
    return { error: "Statut invalide" };
  }

  if (date_limite !== null) {
    if (
      typeof date_limite !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date_limite) ||
      Number.isNaN(Date.parse(date_limite)) ||
      new Date(date_limite).toISOString().slice(0, 10) !== date_limite
    ) {
      return { error: "Date invalide" };
    }
  }

  return {
    task: {
      titre: titre.trim(),
      description: description.trim(),
      priorite,
      statut,
      date_limite
    }
  };
}

export default async function handler(request) {
  const method = request.method;

  if (!["GET", "POST", "PUT", "DELETE"].includes(method)) {
    return json({ error: "Méthode non autorisée" }, 405);
  }

  // Toutes les opérations nécessitent une connexion.
  if (!isLoggedIn(request)) {
    return json({ error: "Connexion requise" }, 401);
  }

  // Vérifier l'origine des modifications.
  if (method !== "GET") {
    const origin = request.headers.get("origin");
    const expectedOrigin = process.env.APP_ORIGIN;

    if (!expectedOrigin) {
      return json({ error: "APP_ORIGIN manquant" }, 500);
    }

    if (origin !== expectedOrigin) {
      return json({ error: "Origine non autorisée" }, 403);
    }
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    return json({ error: "Configuration serveur manquante" }, 500);
  }

  const supabase = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });

  try {
    // GET
    if (method === "GET") {
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      return json({ tasks: data });
    }

    const contentType =
      request.headers.get("content-type") || "";

    if (
      !contentType.toLowerCase().startsWith("application/json")
    ) {
      return json({ error: "JSON requis" }, 415);
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return json({ error: "JSON invalide" }, 400);
    }

    // POST
    if (method === "POST") {
      const result = validateTask(body);

      if (result.error) {
        return json(result, 400);
      }

      const { data, error } = await supabase
        .from("tasks")
        .insert(result.task)
        .select()
        .single();

      if (error) throw error;

      return json({
        message: "Tâche ajoutée",
        task: data
      }, 201);
    }

    if (!validId(body?.id)) {
      return json({ error: "ID invalide" }, 400);
    }

    // PUT
    if (method === "PUT") {
      const result = validateTask(body);

      if (result.error) {
        return json(result, 400);
      }

      const { data, error } = await supabase
        .from("tasks")
        .update(result.task)
        .eq("id", body.id)
        .select()
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        return json({ error: "Tâche introuvable" }, 404);
      }

      return json({
        message: "Tâche modifiée",
        task: data
      });
    }

    // DELETE
    const { data, error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", body.id)
      .select("id")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return json({ error: "Tâche introuvable" }, 404);
    }

    return json({ message: "Tâche supprimée" });

  } catch (error) {
    console.error("Erreur database:", error.message);

    return json({
      error: "Erreur de la base de données"
    }, 500);
  }
}
