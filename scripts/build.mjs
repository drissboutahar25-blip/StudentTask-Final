
import {
  rm,
  mkdir,
  copyFile,
  cp
} from "node:fs/promises";

const output = "dist";

// Nettoyer les anciens fichiers
await rm(output, {
  recursive: true,
  force: true
});

// Créer le dossier public
await mkdir(output, {
  recursive: true
});

// Copier uniquement le frontend
await copyFile("index.html", "dist/index.html");
await copyFile("login.html", "dist/login.html");

await cp("assets", "dist/assets", {
  recursive: true
});

console.log("Build StudentTask terminé !");
console.log("Frontend prêt dans dist/");
