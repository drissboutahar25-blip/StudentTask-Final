
import { createClient } from "@supabase/supabase-js";
import { isLoggedIn } from "../lib/auth.mjs";

// StudentTask - Backend CRUD
// Driss : Backend + Supabase PostgreSQL

const allowedPriorities = ["Haute", "Moyenne", "Basse"];
const allowedStatuses = ["À faire", "En cours", "Terminée"];

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store"
    }
  });
}

// Vérifier les identifiants UUID
function validId(id) {
  return (
    typeof id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
  );
}

// Vérifier les données d'une tâche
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
    return {
      error: "Titre invalide (1 à 150 caractères)"
    };
  }

  if (
    typeof description !== "string" ||
    description.length > 5000
  ) {
    return { error: "Description invalide" };
  }

  if (!allowedPriorities.includes(priorite)) {
    return { error: "Priorité invalide" };
  }

  if (!allowedStatuses.includes(statut)) {
    return { error: "Statut invalide" };
  }

  if (date_limite !== null) {
    if (
      typeof date_limite !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date_limite) ||
      Number.isNaN(Date.parse(date_limite)) ||
      new Date(date_limite).toISOString().slice(0, 10) !== date_limite
    ) {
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

// Vérifier la session et l'origine des requêtes
function checkAccess(request) {
  if (!isLoggedIn(request)) {
    return json({ error: "Connexion requise" }, 401);
  }

  const expectedOrigin = process.env.APP_ORIGIN;
  const receivedOrigin = request.headers.get("origin");

  if (!expectedOrigin) {
    return json(
      { error: "APP_ORIGIN non configuré" },
      500
    );
  }

  if (receivedOrigin !== expectedOrigin) {
    console.warn("Origine non autorisée");
    return json(
      { error: "Origine non autorisée" },
      403
    );
  }

  return null;
}

export default async function handler(request) {
  const method = request.method;

  // Méthodes autorisées
  if (!["GET", "POST", "PUT", "DELETE"].includes(method)) {
    return json(
      { error: "Méthode non autorisée" },
      405
    );
  }

  // Vérifier les variables d'environnement
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    return json(
      { error: "Configuration serveur manquante" },
      500
    );
  }

  // Sécuriser POST, PUT et DELETE
  if (method !== "GET") {
    const accessError = checkAccess(request);

    if (accessError) {
      return accessError;
    }
  }

  // Connexion à Supabase
  const supabase = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });

  try {

    // ======================================
    // GET : Afficher les tâches
    // ======================================

    if (method === "GET") {
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .order("created_at", {
          ascending: false
        });

      if (error) throw error;

      return json({ tasks: data });
    }

    // Vérifier Content-Type
    const contentType =
      request.headers.get("content-type") || "";

    if (
      !contentType.toLowerCase()
        .startsWith("application/json")
    ) {
      return json(
        { error: "JSON requis" },
        415
      );
    }

    // Lire les données JSON
    let body;

    try {
      body = await request.json();
    } catch {
      return json(
        { error: "JSON invalide" },
        400
      );
    }

    // ======================================
    // POST : Ajouter une tâche
    // ======================================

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

      return json(
        {
          message: "Tâche ajoutée",
          task: data
        },
        201
      );
    }

    // Vérifier l'ID pour PUT et DELETE
    if (!validId(body?.id)) {
      return json(
        { error: "ID invalide" },
        400
      );
    }

    // ======================================
    // PUT : Modifier une tâche
    // ======================================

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
        return json(
          { error: "Tâche introuvable" },
          404
        );
      }

      return json({
        message: "Tâche modifiée",
        task: data
      });
    }

    // ======================================
    // DELETE : Supprimer une tâche
    // ======================================

    const { data, error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", body.id)
      .select("id")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return json(
        { error: "Tâche introuvable" },
        404
      );
    }

    return json({
      message: "Tâche supprimée"
    });

  } catch (error) {
    console.error("Erreur database:", error.message);

    return json(
      { error: "Erreur de la base de données" },
      500
    );
  }
}
