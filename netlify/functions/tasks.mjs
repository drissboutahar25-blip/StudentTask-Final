
import { createClient } from "@supabase/supabase-js";

const allowedPriorities = ["Haute", "Moyenne", "Basse"];
const allowedStatuses = ["À faire", "En cours", "Terminée"];

function json(data, status = 200) {
  return Response.json(data, { status });
}

function validId(id) {
  return typeof id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

function validateTask(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Données invalides" };
  }

  const titre = body.titre;

  if (typeof titre !== "string" ||
      !titre.trim() ||
      titre.length > 150) {
    return { error: "Titre invalide (1 à 150 caractères)" };
  }

  const description = body.description ?? "";
  const priorite = body.priorite ?? "Moyenne";
  const statut = body.statut ?? "À faire";
  const date_limite = body.date_limite || null;

  if (typeof description !== "string" ||
      description.length > 5000) {
    return { error: "Description invalide" };
  }

  if (!allowedPriorities.includes(priorite)) {
    return { error: "Priorité invalide" };
  }

  if (!allowedStatuses.includes(statut)) {
    return { error: "Statut invalide" };
  }

  if (date_limite !== null) {
    if (typeof date_limite !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date_limite) ||
        Number.isNaN(Date.parse(date_limite)) ||
        new Date(date_limite).toISOString().slice(0, 10) !== date_limite) {
      return { error: "Date limite invalide" };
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

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    return json({ error: "Configuration serveur manquante" }, 500);
  }

  // Protection temporaire des opérations d'écriture.
  // Ne jamais mettre ADMIN_TOKEN dans le JavaScript du frontend.
  if (method !== "GET") {
    const adminToken = process.env.ADMIN_TOKEN;
    const receivedToken = request.headers.get("x-admin-token");

    if (!adminToken || !receivedToken ||
        receivedToken !== adminToken) {
      return json({ error: "Accès non autorisé" }, 401);
    }
  }

  const supabase = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });

  try {
    // GET : afficher les tâches
    if (method === "GET") {
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return json({ tasks: data });
    }

    if (!(request.headers.get("content-type") || "")
        .toLowerCase().startsWith("application/json")) {
      return json({ error: "JSON requis" }, 415);
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return json({ error: "JSON invalide" }, 400);
    }

    // POST : ajouter une tâche
    if (method === "POST") {
      const result = validateTask(body);
      if (result.error) return json(result, 400);

      const { data, error } = await supabase
        .from("tasks")
        .insert(result.task)
        .select()
        .single();

      if (error) throw error;
      return json({ task: data }, 201);
    }

    // PUT et DELETE : identifier la tâche
    if (!validId(body?.id)) {
      return json({ error: "ID invalide" }, 400);
    }

    // PUT : modifier une tâche
    if (method === "PUT") {
      const result = validateTask(body);
      if (result.error) return json(result, 400);

      const { data, error } = await supabase
        .from("tasks")
        .update(result.task)
        .eq("id", body.id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) return json({ error: "Tâche introuvable" }, 404);

      return json({ task: data });
    }

    // DELETE : supprimer une tâche
    const { data, error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", body.id)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) return json({ error: "Tâche introuvable" }, 404);

    return json({ message: "Tâche supprimée" });

  } catch (error) {
    console.error("Erreur database:", error.message);
    return json({ error: "Erreur de la base de données" }, 500);
  }
}
