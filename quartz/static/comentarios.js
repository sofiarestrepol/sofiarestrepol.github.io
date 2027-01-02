// Comentarios sin cuenta, guardados en Supabase.
// Mientras SUPABASE_URL o SUPABASE_KEY estén vacíos, la caja no aparece.
// Llena estos dos valores tú misma desde Supabase > Project Settings > API
// (la URL del proyecto y la llave pública "anon" o "publishable", nunca la "service_role" ni la "secret").
;(() => {
  const SUPABASE_URL = "https://hidcrbouljyjlfinpvme.supabase.co"
  const SUPABASE_KEY = "sb_publishable_TVTO3ceuBEHF62mIwdz8Mg_eihhOoKK"

  // Páginas sin comentarios (por su dirección). Agrega o quita las que quieras.
  const SIN_COMENTARIOS = ["404"]
  const SIN_COMENTARIOS_PREFIJOS = ["tags/"]

  if (!SUPABASE_URL || !SUPABASE_KEY) return

  const API = `${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/comentarios`
  const headers = { apikey: SUPABASE_KEY, "Content-Type": "application/json" }
  if (SUPABASE_KEY.startsWith("eyJ")) headers.Authorization = `Bearer ${SUPABASE_KEY}`

  const el = (tag, attrs = {}, text) => {
    const n = document.createElement(tag)
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
    if (text !== undefined) n.textContent = text
    return n
  }

  // Likes: cada navegador recuerda a qué comentarios ya les dio like.
  const LIKES_KEY = "comentarios-likes"
  const gustados = () => {
    try {
      return JSON.parse(localStorage.getItem(LIKES_KEY)) || []
    } catch {
      return []
    }
  }

  function pintarLike(boton, n, activo) {
    boton.dataset.likes = String(n)
    boton.textContent = `${activo ? "♥" : "♡"} ${n}`
    boton.classList.toggle("activo", activo)
    boton.disabled = activo
    boton.setAttribute("aria-pressed", String(activo))
    boton.setAttribute("aria-label", activo ? `Te gusta · ${n} likes` : `Dar like · ${n} likes`)
  }

  async function darLike(id, boton) {
    const lista = gustados()
    if (lista.includes(id)) return
    const antes = Number(boton.dataset.likes) || 0
    pintarLike(boton, antes + 1, true) // se ve al instante; si falla, se devuelve
    try {
      const res = await fetch(`${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/rpc/dar_like`, {
        method: "POST",
        headers,
        body: JSON.stringify({ comentario: id }),
      })
      if (!res.ok) throw new Error(res.status)
      const total = await res.json()
      localStorage.setItem(LIKES_KEY, JSON.stringify([...lista, id]))
      pintarLike(boton, typeof total === "number" ? total : antes + 1, true)
    } catch {
      pintarLike(boton, antes, false)
    }
  }

  const fecha = (iso) =>
    new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" })

  async function cargar(pagina, lista, aviso) {
    try {
      const filtro = `&visible=eq.true&pagina=eq.${encodeURIComponent(pagina)}&order=creado.asc`
      let res = await fetch(`${API}?select=id,nombre,mensaje,creado,likes${filtro}`, { headers })
      // Si la base todavía no tiene likes (falta correr supabase/likes.sql), carga sin likes.
      if (!res.ok) res = await fetch(`${API}?select=nombre,mensaje,creado${filtro}`, { headers })
      if (!res.ok) throw new Error(res.status)
      const filas = await res.json()
      lista.replaceChildren()
      if (!filas.length) {
        aviso.textContent = "Todavía no hay comentarios. ¡Sé la primera persona!"
        return
      }
      aviso.textContent = ""
      for (const f of filas) {
        const li = el("li", { class: "comentario" })
        const cab = el("div", { class: "comentario-cabecera" })
        cab.append(el("strong", {}, f.nombre), el("span", {}, ` · ${fecha(f.creado)}`))
        li.append(cab, el("p", {}, f.mensaje))
        if (f.id !== undefined && f.likes !== undefined) {
          const like = el("button", { type: "button", class: "comentario-like" })
          pintarLike(like, f.likes, gustados().includes(f.id))
          like.addEventListener("click", () => darLike(f.id, like))
          li.append(like)
        }
        lista.append(li)
      }
    } catch {
      aviso.textContent = "No pude cargar los comentarios ahora mismo."
    }
  }

  function montar() {
    document.getElementById("comentarios")?.remove()
    const pagina = document.body.dataset.slug || "index"
    if (SIN_COMENTARIOS.includes(pagina)) return
    if (SIN_COMENTARIOS_PREFIJOS.some((p) => pagina.startsWith(p))) return
    const destino = document.querySelector(".center .page-footer") || document.querySelector(".center")
    if (!destino) return

    const caja = el("section", { id: "comentarios" })
    const titulo = el("h3", {}, "Comentarios")
    const aviso = el("p", { class: "comentarios-aviso" }, "Cargando…")
    const lista = el("ul", { class: "comentarios-lista" })

    const form = el("form", { class: "comentarios-form" })
    const nombre = el("input", {
      name: "nombre",
      placeholder: "Tu nombre",
      maxlength: "60",
      required: "",
    })
    const mensaje = el("textarea", {
      name: "mensaje",
      placeholder: "Escribe tu comentario…",
      maxlength: "2000",
      rows: "3",
      required: "",
    })
    // Campo trampa: las personas no lo ven; los robots lo llenan y se descartan.
    const trampa = el("input", {
      name: "web",
      tabindex: "-1",
      autocomplete: "off",
      class: "comentarios-trampa",
      "aria-hidden": "true",
    })
    const boton = el("button", { type: "submit" }, "Comentar")
    const estado = el("span", { class: "comentarios-estado" })
    form.append(nombre, mensaje, trampa, boton, estado)

    form.addEventListener("submit", async (e) => {
      e.preventDefault()
      if (trampa.value) return
      const n = nombre.value.trim()
      const m = mensaje.value.trim()
      if (!n || !m) return
      boton.disabled = true
      estado.textContent = "Enviando…"
      try {
        const res = await fetch(API, {
          method: "POST",
          headers: { ...headers, Prefer: "return=minimal" },
          body: JSON.stringify({ pagina, nombre: n, mensaje: m }),
        })
        if (!res.ok) throw new Error(res.status)
        localStorage.setItem("comentarios-nombre", n)
        mensaje.value = ""
        estado.textContent = "¡Gracias! 💚"
        await cargar(pagina, lista, aviso)
      } catch {
        estado.textContent = "No se pudo enviar. Intenta de nuevo en un rato."
      } finally {
        boton.disabled = false
      }
    })
    nombre.value = localStorage.getItem("comentarios-nombre") || ""

    caja.append(titulo, aviso, lista, form)
    destino.prepend(caja)
    cargar(pagina, lista, aviso)
  }

  document.addEventListener("nav", montar)
  if (document.readyState !== "loading" && document.body.dataset.slug) montar()
})()
