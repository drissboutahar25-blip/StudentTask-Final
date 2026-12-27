"use strict";

const API = "/api/tasks";
let tasks = [];

const $ = id => document.getElementById(id);

function showMessage(message) {
  $("message").textContent = message;
}

async function apiRequest(method, body) {
  const options = {
    method,
    headers: { "Content-Type": "application/json" }
  };

  if (body !== undefined) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(API, options);
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Erreur serveur");
  }

  return result;
}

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

function updateStats() {
  $("total").textContent = tasks.length;

  $("todo").textContent = tasks.filter(
    t => t.statut === "À faire"
  ).length;

  $("progress").textContent = tasks.filter(
    t => t.statut === "En cours"
  ).length;

  $("completed").textContent = tasks.filter(
    t => t.statut === "Terminée"
  ).length;
}

function renderTasks() {
  const query = $("search").value.toLowerCase();
  const status = $("filter-status").value;

  const filtered = tasks.filter(task => {
    const matchesText =
      task.titre.toLowerCase().includes(query);

    const matchesStatus =
      !status || task.statut === status;

    return matchesText && matchesStatus;
  });

  const tbody = $("tasks-list");
  tbody.replaceChildren();

  if (!filtered.length) {
    const row = tbody.insertRow();
    const cell = row.insertCell();
    cell.colSpan = 5;
    cell.textContent = "Aucune tâche trouvée.";
    return;
  }

  filtered.forEach(task => {
    const row = tbody.insertRow();

    [
      task.titre,
      task.priorite,
      task.statut,
      task.date_limite || "-"
    ].forEach(value => {
      const cell = row.insertCell();
      cell.textContent = value;
    });

    const actions = row.insertCell();

    const editBtn = document.createElement("button");
    editBtn.textContent = "Modifier";
    editBtn.addEventListener("click", () => editTask(task.id));

    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "Supprimer";
    deleteBtn.className = "danger";
    deleteBtn.addEventListener("click", () => deleteTask(task.id));

    actions.append(editBtn, deleteBtn);
  });
}

function editTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  $("task-id").value = task.id;
  $("titre").value = task.titre;
  $("description").value = task.description || "";
  $("priorite").value = task.priorite;
  $("statut").value = task.statut;
  $("date_limite").value = task.date_limite || "";

  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteTask(id) {
  if (!confirm("Supprimer cette tâche ?")) return;

  try {
    await apiRequest("DELETE", { id });
    showMessage("Tâche supprimée !");
    await loadTasks();
  } catch (error) {
    showMessage(error.message);
  }
}

$("task-form").addEventListener("submit", async event => {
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

  try {
    if (id) {
      await apiRequest("PUT", { id, ...task });
    } else {
      await apiRequest("POST", task);
    }

    $("task-form").reset();
    $("task-id").value = "";
    showMessage("Tâche enregistrée !");
    await loadTasks();
  } catch (error) {
    showMessage(error.message);
  } finally {
    button.disabled = false;
  }
});

$("task-form").addEventListener("reset", () => {
  $("task-id").value = "";
});

$("search").addEventListener("input", renderTasks);
$("filter-status").addEventListener("change", renderTasks);
$("refresh-btn").addEventListener("click", loadTasks);

loadTasks();