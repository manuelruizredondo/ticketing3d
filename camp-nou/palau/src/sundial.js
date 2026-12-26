// Sin simulador de sol: el botón no se muestra.
export const momentLabel=()=>'',seatLight=()=>'',timeControls=()=>''
export function setupSun(){
 const none=()=>{}
 for(const id of ['sunButton','sunPanel'])document.getElementById(id)?.remove()
 return {refresh:none,close:none,go:none}
}
