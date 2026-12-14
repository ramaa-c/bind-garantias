import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

export const anclaTercero = (id) => `tercero-${id}`;

export function useTerceroDeUrl(personas, abrir) {
  const [searchParams, setSearchParams] = useSearchParams();
  const tercero = searchParams.get("tercero");

  useEffect(() => {
    if (!tercero) return;
    const persona = (personas || []).find((p) => String(p.id) === tercero);
    if (!persona) return;
    abrir?.(persona.id);
    setSearchParams(
      (previos) => {
        const nuevos = new URLSearchParams(previos);
        nuevos.delete("tercero");
        return nuevos;
      },
      { replace: true },
    );
    requestAnimationFrame(() => {
      document
        .getElementById(anclaTercero(persona.id))
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [tercero, personas, abrir, setSearchParams]);
}
