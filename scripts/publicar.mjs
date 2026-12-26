#!/usr/bin/env node
// Publica en un solo paso: copia las notas con `published: true` del vault,
// guarda los cambios de content/ y los sube a v5 (GitHub Pages publica solo).
// Uso: npm run publicar        (para ver antes qué saldría: npm run sync:check)
import { execFileSync } from "node:child_process"

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: "inherit", ...opts })
const out = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8" }).trim()

const branch = out("git", ["rev-parse", "--abbrev-ref", "HEAD"])
if (branch !== "v5") {
  console.error(`✖ Estás en la rama «${branch}». Cámbiate a v5 (git checkout v5) y vuelve a intentarlo.`)
  process.exit(1)
}

run("node", ["scripts/sync-obsidian.mjs"])

if (!out("git", ["status", "--porcelain", "--", "content"])) {
  console.log("\nNada nuevo que publicar.")
  process.exit(0)
}

run("git", ["add", "--all", "--", "content"])
run("git", ["commit", "-m", "Publicar notas"])
run("git", ["push", "origin", "v5"])
console.log("\n✔ Subido. La página se actualiza sola en unos minutos.")
