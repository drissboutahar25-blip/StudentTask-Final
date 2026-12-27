"use strict";

const API = "/.netlify/functions/tasks";

let tasks = [];

const $ = (id) => document.getElementById(id);

function showMessage(message) {
  $("message").textContent = message;
}

async function apiRequest(method, body) {
  const options = {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json"
    }
  };

  if (body !== undefined) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(API, options);

  const result = await response.json();

  if (response.status === 401) {
    window.location.replace("login.html");
    throw new Error("Session expirée");
  }

  if (!response.ok) {
    throw new Error(
      result.error || "Erreur du serveur"
    );
  }

  return result;
}

// Vérifier la connexion avant d'afficher le dashboard
async function checkSession() {
  try {
    const response = await fetch(
      "/.netlify/functions/me",
      {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      }
    );

    if (!response.ok) {
      throw new Error("Session invalide");
    }

    const result = await response.json();

    if (!result.authenticated) {
      window.location.replace("login.html");
      return;
    }

    $("dashboard").hidden = false;

    await loadTasks();

  } catch (error) {
    window.location.replace("login.html");
  }
}

// Déconnexion
async function logout() {
  const button = $("logout-btn");
  button.disabled = true;

  try {
    const response = await fetch(
      "/.netlify/functions/logout",
      {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json"
        }
      }
    );

    if (!response.ok) {
      throw new Error("Erreur de déconnexion");
    }

    window.location.replace("login.html");

  } catch (error) {
    alert(error.message);
    button.disabled = false;
  }
}

// Charger les tâches
async function loadTasks() {
  try {
    const result = await apiRequest("GET");

    tasks = result.tasks || [];

    renderTasks();
    updateStats();

  } catch (error) {
    showMessage(error.message);
  }
}

// Mettre à jour les statistiques
function updateStats() {
  $("total").textContent = tasks.length;

  $("todo").textContent = tasks.filter(
    task => task.statut === "À faire"
  ).length;

  $("progress").textContent = tasks.filter(
    task => task.statut === "En cours"
  ).length;

  $("completed").textContent = tasks.filter(
    task => task.statut === "Terminée"
  ).length;
}

// Afficher les tâches
function renderTasks() {
  const query = $("search").value
    .toLowerCase()
    .trim();

  const selectedStatus = $("filter-status").value;

  const filtered = tasks.filter(task => {
    const title = task.titre.toLowerCase();

    const description = (
      task.description || ""
    ).toLowerCase();

    const matchesSearch =
      title.includes(query) ||
      description.includes(query);

    const matchesStatus =
      !selectedStatus ||
      task.statut === selectedStatus;

    return matchesSearch && matchesStatus;
  });

  const tbody = $("tasks-list");

  tbody.replaceChildren();

  if (filtered.length === 0) {
    const row = tbody.insertRow();
    const cell = row.insertCell();

    cell.colSpan = 5;
    cell.textContent = "Aucune tâche trouvée.";

    return;
  }

  filtered.forEach(task => {
    const row = tbody.insertRow();

    const values = [
      task.titre,
      task.priorite,
      task.statut,
      task.date_limite || "-"
    ];

    values.forEach(value => {
      const cell = row.insertCell();
      cell.textContent = value;
    });

    const actions = row.insertCell();

    const editButton = document.createElement("button");
    editButton.textContent = "Modifier";
    editButton.className = "secondary";

    editButton.addEventListener("click", () => {
      editTask(task.id);
    });

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Supprimer";
    deleteButton.className = "danger";

    deleteButton.addEventListener("click", () => {
      deleteTask(task.id);
    });

    actions.append(editButton, deleteButton);
  });
}

// Modifier une tâche
function editTask(id) {
  const task = tasks.find(task => task.id === id);

  if (!task) {
    return;
  }

  $("task-id").value = task.id;
  $("titre").value = task.titre;
  $("description").value = task.description || "";
  $("priorite").value = task.priorite;
  $("statut").value = task.statut;
  $("date_limite").value = task.date_limite || "";

  $("save-btn").textContent = "Enregistrer les modifications";

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

// Supprimer une tâche
async function deleteTask(id) {
  const confirmed = confirm(
    "Voulez-vous supprimer cette tâche ?"
  );

  if (!confirmed) {
    return;
  }

  try {
    await apiRequest("DELETE", { id });

    showMessage("Tâche supprimée avec succès.");

    await loadTasks();

  } catch (error) {
    showMessage(error.message);
  }
}

// Ajouter ou enregistrer une modification
async function saveTask(event) {
  event.preventDefault();

  const id = $("task-id").value;

  const task = {
    titre: $("titre").value.trim(),
    description: $("description").value.trim(),
    priorite: $("priorite").value,
    statut: $("statut").value,
    date_limite: $("date_limite").value || null
  };

  if (!task.titre) {
    showMessage("Le titre est obligatoire.");
    return;
  }

  const button = $("save-btn");

  button.disabled = true;
  showMessage("");

  try {
    if (id) {
      await apiRequest("PUT", {
        id,
        ...task
      });
    } else {
      await apiRequest("POST", task);
    }

    $("task-form").reset();
    $("task-id").value = "";

    button.textContent = "Enregistrer";

    showMessage("Tâche enregistrée avec succès.");

    await loadTasks();

  } catch (error) {
    showMessage(error.message);

  } finally {
    button.disabled = false;
  }
}

// Initialisation
$("task-form").addEventListener("submit", saveTask);

$("task-form").addEventListener("reset", () => {
  $("task-id").value = "";
  $("save-btn").textContent = "Enregistrer";
});

$("search").addEventListener("input", renderTasks);

$("filter-status").addEventListener(
  "change",
  renderTasks
);

$("refresh-btn").addEventListener(
  "click",
  loadTasks
);

$("logout-btn").addEventListener(
  "click",
  logout
);

// Vérification de la session au chargement
checkSession();