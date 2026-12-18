const PATRON_TOKEN = /\(|\)|[^\s()]+/g;
const PATRON_CDA = /^cda(\d+)$/i;
const PATRON_OPERADOR = /^(and|or)$/i;

const tipoDe = (texto) => {
  if (PATRON_CDA.test(texto)) return "cda";
  if (PATRON_OPERADOR.test(texto)) return "operador";
  if (texto === "(") return "abre";
  if (texto === ")") return "cierra";
  return "desconocido";
};

const listar = (items) => {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
};

const errorDeEstructura = (tokens) => {
  let profundidad = 0;
  let esperaOperando = true;
  let anterior = null;

  for (const token of tokens) {
    const { tipo, texto } = token;
    if (tipo === "cda") {
      if (!esperaOperando) {
        return `Falta and u or entre ${anterior.texto} y ${texto}.`;
      }
      esperaOperando = false;
    } else if (tipo === "abre") {
      if (!esperaOperando) {
        return `Falta and u or entre ${anterior.texto} y el paréntesis que abre.`;
      }
      profundidad += 1;
    } else if (tipo === "cierra") {
      if (esperaOperando) {
        if (anterior?.tipo === "abre") return "Hay paréntesis vacíos: poné al menos un criterio adentro.";
        if (anterior?.tipo === "operador") return `Falta un criterio después de "${anterior.texto}", antes de cerrar el paréntesis.`;
        return "Hay un paréntesis que cierra sin nada antes.";
      }
      if (profundidad === 0) return "Hay un paréntesis que cierra sin otro que abra antes.";
      profundidad -= 1;
    } else if (tipo === "operador") {
      if (esperaOperando) {
        if (!anterior) return `La expresión no puede empezar con "${texto}".`;
        if (anterior.tipo === "operador") return `"${anterior.texto}" y "${texto}" están seguidos: falta un criterio entre los dos.`;
        if (anterior.tipo === "abre") return `Después de abrir un paréntesis va un criterio, no "${texto}".`;
      }
      esperaOperando = true;
    }
    anterior = token;
  }

  if (esperaOperando && anterior?.tipo === "operador") {
    return `La expresión no puede terminar en "${anterior.texto}": falta un criterio después.`;
  }
  if (profundidad > 0) {
    return profundidad === 1 ? "Falta cerrar un paréntesis." : `Faltan cerrar ${profundidad} paréntesis.`;
  }
  return null;
};

export const validarExpresionAgrupacion = (expresion, idsActivos = []) => {
  const texto = String(expresion || "").trim();
  if (!texto) {
    return {
      errores: ["Escribí la expresión, o elegí Todos o Al menos uno."],
      advertencias: [],
    };
  }

  const tokens = (texto.match(PATRON_TOKEN) || []).map((t) => ({ texto: t, tipo: tipoDe(t) }));
  const errores = [];

  const desconocidos = [...new Set(tokens.filter((t) => t.tipo === "desconocido").map((t) => `"${t.texto}"`))];
  if (desconocidos.length > 0) {
    errores.push(
      `${listar(desconocidos)} ${desconocidos.length === 1 ? "no es un criterio ni un operador" : "no son criterios ni operadores"}. Usá códigos como cda12, and, or y paréntesis.`,
    );
  }

  const estructura = desconocidos.length === 0 ? errorDeEstructura(tokens) : null;
  if (estructura) errores.push(estructura);

  const activos = new Set(idsActivos.map(String));
  const usados = [...new Set(tokens.filter((t) => t.tipo === "cda").map((t) => t.texto.match(PATRON_CDA)[1]))];
  const inactivos = usados.filter((id) => !activos.has(String(Number(id))));
  if (inactivos.length > 0) {
    const codigos = inactivos.map((id) => `cda${id}`);
    errores.push(
      `${listar(codigos)} ${codigos.length === 1 ? "no está activo" : "no están activos"} en esta pantalla: activalo en la tabla o sacalo de la expresión.`,
    );
  }

  if (tokens.some((t) => t.tipo === "abre" || t.tipo === "cierra")) {
    const par = usados
      .flatMap((a) => usados.map((b) => [a, b]))
      .find(([a, b]) => a !== b && b.startsWith(a));
    if (par) {
      errores.push(
        `Con cda${par[0]} y cda${par[1]} en la misma expresión no se pueden usar paréntesis: el motor los confunde. Escribila sin paréntesis (and se resuelve antes que or).`,
      );
    }
  }

  const usadosNormalizados = new Set(usados.map((id) => String(Number(id))));
  const sinUsar = [...activos].filter((id) => !usadosNormalizados.has(id)).map((id) => `cda${id}`);
  const advertencias =
    errores.length === 0 && sinUsar.length > 0
      ? [
          `${listar(sinUsar)} ${sinUsar.length === 1 ? "está activo pero no figura" : "están activos pero no figuran"} en la expresión, así que no se ${sinUsar.length === 1 ? "evalúa" : "evalúan"}.`,
        ]
      : [];

  return { errores, advertencias };
};
