// Abre en otra pestaña los links a otras páginas web (Instagram, YouTube, LinkedIn…).
// Los links internos del sitio y los de correo (mailto:) siguen igual.
;(() => {
  document.addEventListener(
    "click",
    (e) => {
      const link = e.target.closest && e.target.closest("a[href]")
      if (!link) return
      if (!/^https?:$/.test(link.protocol) || link.origin === location.origin) return
      link.target = "_blank"
      link.rel = "noopener noreferrer"
    },
    true,
  )
})()
