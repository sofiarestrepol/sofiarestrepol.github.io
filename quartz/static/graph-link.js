// Abre el grafo global al hacer click en un link a #grafo, por ejemplo [grafo](#grafo),
// o en una imagen con texto alternativo "grafo", por ejemplo ![[foto.png|grafo]].
// Usa el mismo ícono del plugin del grafo, así que se abre igual que siempre.
(function () {
  window.addEventListener(
    "click",
    function (e) {
      if (!e.target.closest) return
      const link = e.target.closest("a")
      const href = (link && link.getAttribute("href")) || ""
      const img = e.target.closest("img")
      const isGraphLink = href.endsWith("#grafo")
      const isGraphImage = img && (img.getAttribute("alt") || "").trim().toLowerCase() === "grafo"
      if (!isGraphLink && !isGraphImage) return

      const icon = document.querySelector(".global-graph-icon")
      if (!icon) return // si esta página no tiene grafo, el link se comporta normal

      // frenamos el click para que el plugin no cierre el grafo apenas se abre
      e.preventDefault()
      e.stopPropagation()
      icon.click()
    },
    true,
  )
})()
