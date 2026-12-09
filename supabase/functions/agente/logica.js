// Lógica pura de agente/correo (sin red). Pruebas: scripts/prueba_servidor.mjs
// resultado: {descarte: motivo} (definitivo: no es una reserva del viaje), {error:{message}} (fallo al guardar) o {repetido?} (guardado).
// Devuelve {status, cuerpo}. Solo 2xx con guardado:true o descartado:true permite que el script de Gmail dé el hilo por listo.
export function respuestaCorreo(c, resultado) {
  const tipo = c?.tipo ?? null;
  if (resultado?.descarte) return { status: 200, cuerpo: { tipo, guardado: false, descartado: true, motivo: resultado.descarte } };
  if (resultado?.error) return { status: 500, cuerpo: { tipo, guardado: false, descartado: false, error: 'could_not_save' } };
  if (resultado?.por_confirmar) return { status: 200, cuerpo: { tipo, guardado: true, por_confirmar: true, repetido: false, motivo: null } }; // [ronda 5] bajo custodia, visible en «por confirmar»
  return { status: 200, cuerpo: { ...c, guardado: true, repetido: !!resultado?.repetido, motivo: null } };
}
