// Muestra los nombres del grafo desde que carga la página, sin tener que hacer zoom.
// El plugin del grafo deja los nombres invisibles hasta el primer evento de zoom,
// así que aquí le damos un "toque" de zoom imperceptible a cada grafo que aparezca.
(function () {
  function nudge(canvas) {
    const r = canvas.getBoundingClientRect()
    canvas.dispatchEvent(
      new WheelEvent("wheel", {
        deltaY: 1,
        clientX: r.left + r.width / 2,
        clientY: r.top + r.height / 2,
        bubbles: true,
        cancelable: true,
      }),
    )
  }

  function watch(canvas) {
    if (canvas.dataset.labelsOn) return
    canvas.dataset.labelsOn = "1"
    // el zoom se registra un poquito después de crear el canvas
    setTimeout(() => nudge(canvas), 400)
    setTimeout(() => nudge(canvas), 1200)
  }

  new MutationObserver(() => {
    document.querySelectorAll(".graph-container canvas").forEach(watch)
  }).observe(document.documentElement, { childList: true, subtree: true })
})()
