const decodificarTexto = (bytes) => {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
};

export const decodificarJsonConFallbackLatin1 = (data) => {
  if (!(data instanceof ArrayBuffer)) return data;
  const texto = decodificarTexto(new Uint8Array(data));
  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
};

export const opcionesJsonConFallbackLatin1 = {
  responseType: "arraybuffer",
  transformResponse: [decodificarJsonConFallbackLatin1],
};
