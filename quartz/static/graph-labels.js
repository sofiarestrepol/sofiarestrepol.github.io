// Muestra los nombres del grafo desde que carga la página, sin tener que hacer zoom.
// El plugin del grafo deja los nombres invisibles hasta el primer evento de zoom,
// así que aquí le damos un "toque" de zoom imperceptible a cada grafo que aparezca.
(function () {
  // En el grafo, la home se llama "Home" (la pestaña sigue diciendo "sofiarestrepol").
  // fetchData es la lista de notas que Quartz carga y que el grafo usa para los nombres.
  if (typeof fetchData !== "undefined") {
    fetchData.then((data) => {
      if (data && data.index) data.index.title = "Home"
    })
  }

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
