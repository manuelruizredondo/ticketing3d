// Ruta de cada recurso con la huella de su contenido. El servidor los guarda en
// caché una semana: sin la huella, tras una actualización el navegador mezclaría
// el estadio nuevo con la luz de noche antigua. VERSIONES la pone rollup.config.js.
export const asset=file=>{
 const name=file.replace(/\.\w+$/,'')
 return globalThis.CAMP_ASSETS?.[name]||'assets/'+file+(VERSIONES[file]?'?v='+VERSIONES[file]:'')
}
