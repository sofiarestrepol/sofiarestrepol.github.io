import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"

const config = await loadQuartzConfig()

// Comentarios sin cuenta (Supabase). El código está en quartz/static/comentarios.js
// y no hace nada hasta que llenes la URL y la llave pública allí.
config.plugins.transformers.push({
  name: "Comentarios",
  externalResources: () => ({
    css: [{ content: "/static/comentarios.css" }],
    js: [{ src: "/static/comentarios.js", loadTime: "afterDOMReady", contentType: "external" }],
  }),
})

export default config
export const layout = await loadQuartzLayout()
