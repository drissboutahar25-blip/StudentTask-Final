"use strict";

const form = document.getElementById("login-form");
const message = document.getElementById("login-message");
const button = document.getElementById("login-btn");

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const password =
    document.getElementById("password").value;

  button.disabled = true;
  message.textContent = "";

  try {
    const response = await fetch(
      "/.netlify/functions/login",
      {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ password })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Erreur de connexion"
      );
    }

    window.location.replace("index.html");

  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});