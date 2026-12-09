#!/usr/bin/env node
// Sincroniza las notas con `published: true` del vault de Obsidian hacia content/.
// Uso: node scripts/sync-obsidian.mjs [--dry-run] [--force]
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const DRY = process.argv.includes("--dry-run")
const FORCE = process.argv.includes("--force")
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "obsidian-sync.config.json"), "utf8"))
const VAULT = cfg.vault
const OUT = path.join(ROOT, cfg.output ?? "content")

const nfc = (s) => s.normalize("NFC")
const key = (s) => nfc(s).toLowerCase()
const toPosix = (p) => nfc(p.split(path.sep).join("/"))
const fail = (msg) => {
  console.error(`✖ ${msg}`)
  process.exit(1)
}

if (!fs.existsSync(VAULT)) fail(`No encuentro el vault: ${VAULT}`)

// 1. Recorrer el vault
const ignored = new Set((cfg.ignore ?? []).map(key))
const notes = []
const files = []
const cloudOnly = []
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = nfc(e.name)
    const abs = path.join(dir, e.name)
    const rel = toPosix(path.relative(VAULT, abs))
    if (name.endsWith(".icloud")) {
      cloudOnly.push(rel)
      continue
    }
    if (name.startsWith(".") || ignored.has(key(name)) || ignored.has(key(rel))) continue
    if (e.isDirectory()) walk(abs)
    else if (e.isFile()) {
      const item = { abs, rel, isNote: name.toLowerCase().endsWith(".md") }
      ;(item.isNote ? notes : files).push(item)
    }
  }
}
walk(VAULT)

// 2. Índice para resolver enlaces como Obsidian (ruta o nombre más corto)
const byPath = new Map()
const byName = new Map()
function register(item) {
  const noExt = item.isNote ? item.rel.slice(0, -3) : item.rel
  const names = [noExt.split("/").pop()]
  const paths = [noExt]
  if (item.isNote) {
    names.push(names[0] + ".md")
    paths.push(item.rel)
  }
  for (const p of paths) byPath.set(key(p), item)
  for (const n of names) {
    const prev = byName.get(key(n))
    if (!prev || item.rel.length < prev.rel.length) byName.set(key(n), item)
  }
}
notes.forEach(register)
files.forEach(register)

function resolve(target, fromRel) {
  const t = nfc(target).trim().replace(/^\.\//, "")
  if (!t) return null
  const dir = path.posix.dirname(fromRel)
  for (const c of [path.posix.join(dir, t), t.replace(/^\/+/, "")]) {
    const hit = byPath.get(key(path.posix.normalize(c)))
    if (hit) return hit
  }
  return byName.get(key(t.split("/").pop())) ?? null
}

// 3. Qué se publica
function splitFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(\r?\n|$)/)
  return m
    ? { fm: m[1], raw: m[0], body: text.slice(m[0].length) }
    : { fm: "", raw: "", body: text }
}
const isPublished = (fm) => /^published:\s*["']?(true|yes)["']?\s*$/im.test(fm)

const home = byPath.get(key(cfg.home.note))
if (!home) fail(`No encuentro la página de inicio: ${cfg.home.note}`)

const texts = new Map()
const published = new Set([home])
for (const n of notes) {
  const text = fs.readFileSync(n.abs, "utf8")
  texts.set(n, text)
  if (isPublished(splitFrontmatter(text).fm)) published.add(n)
}
const outPath = (n) => (n === home ? "index.md" : n.rel)

// 4. Transformar enlaces
const warnings = []
const assets = new Set()

function transformLinks(text, from) {
  // [[wikilinks]] y ![[embeds]]
  text = text.replace(/(!?)\[\[([^\[\]\n]+?)\]\]/g, (all, bang, inner) => {
    const [rawTarget, ...rest] = inner.split(/\\?\|/)
    const alias = rest.join("|").trim()
    const notePart = rawTarget.split("#")[0].trim()
    const frag = rawTarget.slice(rawTarget.split("#")[0].length)
    if (!notePart) return all // enlace a un encabezado de la misma nota
    const hit = resolve(notePart, from)
    const label = alias || notePart.split("/").pop()
    if (!hit) {
      if (bang && /\.[a-z0-9]+$/i.test(notePart))
        warnings.push(`${from}: falta el archivo «${notePart}»`)
      return bang ? "" : label
    }
    if (!hit.isNote) {
      assets.add(hit)
      return all
    }
    if (!published.has(hit)) return bang ? "" : label
    if (hit === home) return `${bang}[[index${frag}|${label}]]`
    return all
  })

  // [texto](ruta) y ![alt](ruta) locales
  text = text.replace(
    /(!?)\[([^\]\n]*)\]\((<[^>\n]+>|[^)\s]+)((?:\s+"[^"\n]*")?)\)/g,
    (all, bang, label, url) => {
      const u = url.startsWith("<") ? url.slice(1, -1) : url
      if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(u)) return all
      let dec = u
      try {
        dec = decodeURIComponent(u)
      } catch {}
      const p = dec.split("#")[0]
      if (!p) return all
      const hit = resolve(p, from)
      if (!hit) {
        if (bang) warnings.push(`${from}: falta el archivo «${p}»`)
        return all
      }
      if (!hit.isNote) {
        assets.add(hit)
        return all
      }
      if (!published.has(hit)) return bang ? "" : label
      if (hit === home) return `[[index|${label}]]`
      return all
    },
  )
  return text
}

function processBody(body, from) {
  for (const lang of cfg.stripCodeBlocks ?? []) {
    body = body.replace(new RegExp("^```" + lang + "\\b[\\s\\S]*?^```[ \\t]*\\r?\\n?", "gm"), "")
  }
  // No tocar bloques de código ni código en línea
  return body
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`)/)
    .map((seg, i) => (i % 2 ? seg : transformLinks(seg, from)))
    .join("")
}

// 5. Construir el contenido deseado
const desired = new Map()
for (const n of published) {
  let { fm, raw, body } = splitFrontmatter(texts.get(n))
  if (n === home && cfg.home.title && !/^title:/m.test(fm)) {
    const line = `title: ${JSON.stringify(cfg.home.title)}\n`
    raw = raw ? raw.replace(/^---\r?\n/, `---\n${line}`) : `---\n${line}---\n`
  }
  desired.set(outPath(n), Buffer.from(raw + processBody(body, n.rel)))
}
for (const a of assets) desired.set(a.rel, fs.readFileSync(a.abs))

// 6. Comparar con content/
const existing = new Map()
function walkOut(dir) {
  if (!fs.existsSync(dir)) return
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name)
    if (e.name === ".DS_Store") continue
    if (e.isDirectory()) walkOut(abs)
    else existing.set(toPosix(path.relative(OUT, abs)), abs)
  }
}
walkOut(OUT)

const keep = new Set((cfg.keep ?? []).map(nfc))
const added = []
const changed = []
const removed = []
for (const [rel, buf] of desired) {
  if (!existing.has(rel)) added.push(rel)
  else if (!fs.readFileSync(existing.get(rel)).equals(buf)) changed.push(rel)
}
for (const rel of existing.keys()) if (!desired.has(rel) && !keep.has(rel)) removed.push(rel)

// 7. Informe
console.log(`Notas publicadas: ${published.size} · Archivos adjuntos: ${assets.size}`)
for (const r of added) console.log(`  + ${r}`)
for (const r of changed) console.log(`  ~ ${r}`)
for (const r of removed) console.log(`  - ${r}`)
if (!added.length && !changed.length && !removed.length) console.log("  (sin cambios)")
for (const w of warnings) console.log(`⚠ ${w}`)
if (cloudOnly.length) {
  console.log(`⚠ Hay ${cloudOnly.length} archivo(s) sin descargar de iCloud:`)
  for (const c of cloudOnly) console.log(`    ${c}`)
  if (!DRY && !FORCE)
    fail("No sincronizo para no borrar nada por error. Descárgalos en Finder o usa --force.")
}

if (DRY) {
  console.log("\n(prueba: no se cambió nada)")
  process.exit(0)
}

// 8. Aplicar
for (const rel of [...added, ...changed]) {
  const dest = path.join(OUT, rel)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(dest, desired.get(rel))
}
for (const rel of removed) fs.rmSync(existing.get(rel))
function pruneEmpty(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      const sub = path.join(dir, e.name)
      pruneEmpty(sub)
      const left = fs.readdirSync(sub).filter((f) => f !== ".DS_Store")
      if (!left.length) fs.rmSync(sub, { recursive: true })
    }
  }
}
if (fs.existsSync(OUT)) pruneEmpty(OUT)
console.log("\n✔ Listo. Revisa los cambios en VS Code (Source Control) y haz commit + push a v5.")
