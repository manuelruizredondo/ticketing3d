// El Palau usa la butaca, el hormigón, el tipo de letra y el sonido del Camp Nou.
// Lo que solo es suyo está en su carpeta. VERSIONES lo pone rollup.config.js.
export const asset=file=>{
 const v=VERSIONES[file]
 return (v?.[0]??'')+'assets/'+file+(v?'?v='+v[1]:'')
}
