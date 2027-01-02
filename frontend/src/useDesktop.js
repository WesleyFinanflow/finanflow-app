import { useSyncExternalStore } from "react";
// Computador = a partir de 1024px, o mesmo corte do desktop.css. Abaixo disso nada do computador entra na página.
const tela = window.matchMedia("(min-width: 1024px)");
const ouvir = (avisar) => { tela.addEventListener("change", avisar); return () => tela.removeEventListener("change", avisar); };
export const useDesktop = () => useSyncExternalStore(ouvir, () => tela.matches);
