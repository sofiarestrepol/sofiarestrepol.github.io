// Abre el grafo global al hacer click en un link a #grafo, por ejemplo [grafo](#grafo).
// Usa el mismo ícono del plugin del grafo, así que se abre igual que siempre.
(function () {
  window.addEventListener(
    "click",
    function (e) {
      const link = e.target.closest && e.target.closest("a")
      if (!link) return
      const href = link.getAttribute("href") || ""
      if (!href.endsWith("#grafo")) return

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
