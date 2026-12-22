// Arnés de pruebas: carga supabase/functions/<nombre>/index.ts en Node (sin Deno ni red) con un Deno y un cliente de Supabase simulados.
//   const { llamar } = await cargarFuncion('ingest', { env, sb })  →  llamar(url, init) devuelve la Response del manejador.
// El cliente simulado registra cada consulta y la contesta con lo que devuelva `responder(registro)`.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { FILA_VIAJE } from './viaje_sintetico.mjs';

const FN = process.env.FUNCIONES ? pathToFileURL(path.resolve(process.env.FUNCIONES) + '/') : new URL('../../supabase/functions/', import.meta.url); // FUNCIONES: otra carpeta con la misma forma
const AQUI = new URL('./', import.meta.url);
const salida = mkdtempSync(path.join(tmpdir(), 'arnes-'));
let n = 0;

// `viaje`: lo que contesta la tabla public.viaje (fila única, leída con service_role); por defecto el viaje SINTÉTICO de otro año; null = sin fila cargada.
export function crearSb({ responder, rpc, usuario, viaje = FILA_VIAJE } = {}) {
  const registros = [];
  const consulta = (tabla) => {
    const r = { tabla, op: 'select', filtros: [], datos: null, opts: null, unico: false, columnas: null };
    const q = {
      select(c) { r.columnas = c; return q; },
      upsert(d, o) { r.op = 'upsert'; r.datos = d; r.opts = o; return q; },
      insert(d, o) { r.op = 'insert'; r.datos = d; r.opts = o; return q; },
      update(d) { r.op = 'update'; r.datos = d; return q; },
      delete() { r.op = 'delete'; return q; },
      maybeSingle() { r.unico = true; return q; },
      single() { r.unico = true; return q; },
      then(ok, ko) { registros.push(r); if (r.tabla === 'viaje') return Promise.resolve({ data: viaje, error: null }).then(ok, ko); return Promise.resolve().then(() => responder?.(r) ?? { data: r.unico ? null : [], error: null }).then(ok, ko); },
    };
    for (const m of ['eq', 'is', 'in', 'like', 'gte', 'lte', 'limit', 'order', 'neq', 'not']) q[m] = (...a) => { r.filtros.push([m, ...a]); return q; };
    return q;
  };
  return {
    registros, rpcs: [],
    from: consulta,
    rpc(nombre, args) { this.rpcs.push({ nombre, args }); return Promise.resolve(rpc ? rpc(nombre, args) : { data: nombre === 'cuota_consumir' ? true : nombre === 'verificar_credencial' ? (args.p_secreto === 'secreto-de-pruebas-0123456789' ? 'osv' : null) : null, error: null }); },
    auth: { getUser: async () => usuario ?? { data: { user: null } } },
  };
}

export async function cargarFuncion(nombre, { env = {}, sb, anthropic, deno = {} } = {}) {
  let src = readFileSync(new URL(`${nombre}/index.ts`, FN), 'utf8');
  src = stripTypeScriptTypes(src, { mode: 'strip' });
  const dirFuncion = new URL(`${nombre}/`, FN);
  src = src.replace(/from '([^']+)'/g, (_, spec) => {
    if (spec.startsWith('https://esm.sh/')) return `from '${new URL('stub_supabase.mjs', AQUI).href}'`;
    if (spec === 'npm:@anthropic-ai/sdk') return `from '${new URL('stub_anthropic.mjs', AQUI).href}'`;
    if (spec === 'npm:gtfs-realtime-bindings') return `from '${new URL('stub_gtfs.mjs', AQUI).href}'`;
    if (spec.startsWith('.')) return `from '${new URL(spec, dirFuncion).href}'`;
    return `from '${spec}'`;
  });
  const archivo = path.join(salida, `${nombre}-${++n}.mjs`);
  writeFileSync(archivo, src);
  globalThis.__sb = sb; globalThis.__anthropic = anthropic;
  let manejador = null;
  globalThis.Deno = { env: { get: k => env[k] }, serve: h => { manejador = h; }, ...deno };
  await import(pathToFileURL(archivo).href);
  if (!manejador) throw new Error('la función no registró Deno.serve');
  return { llamar: (url, init) => manejador(new Request(url, init)) };
}

// [cierre A1] Bóveda de credenciales EN MEMORIA con el contrato de codex_sql.sql: verificar_credencial y las RPC de escritura
// que verifican DENTRO de su transacción (ingresar_pago_verificado, ingresar_reservas_verificado, ingresar_posicion).
// Emula también la firma VIEJA ingresar_pago(p_rol, p_fila), que escribe sin verificar, para que una prueba que la use falle.
//   const b = bovedaCredenciales({ 'secreto…': { rol: 'osv', alcances: ['pagos'] } }, { alVerificar });  sb = crearSb({ rpc: b.rpc, … })
//   alVerificar(secreto, alcance) corre DESPUÉS de cada verificación correcta: sirve para revocar entre dos llamadas.
export function bovedaCredenciales(validas, { alVerificar, respuestaPago = 'guardado', respuestaPosicion = 'guardado' } = {}) {
  const vivas = new Map(Object.entries(validas)), escrituras = [];
  const verificar = (s, alcance) => { const c = vivas.get(s); return c && c.alcances.includes(alcance) ? c.rol : null; };
  const verificarYAvisar = (s, alcance) => { const rol = verificar(s, alcance); if (rol) alVerificar?.(s, alcance); return rol; };
  const rpc = (nombre, a) => {
    if (nombre === 'cuota_consumir') return { data: true, error: null };
    if (nombre === 'verificar_credencial') return { data: verificarYAvisar(a.p_secreto, a.p_alcance), error: null };
    if (nombre === 'ingresar_pago') { escrituras.push({ nombre, rol: a.p_rol, fila: a.p_fila }); return { data: respuestaPago, error: null }; } // firma vieja: sin verificar
    if (nombre === 'ingresar_pago_verificado') {
      const rol = verificar(a.p_secreto, 'pagos'); if (!rol) return { data: 'credencial_invalida', error: null };
      escrituras.push({ nombre, rol, fila: a.p_fila }); return { data: respuestaPago, error: null };
    }
    if (nombre === 'ingresar_reservas_verificado') {
      if (!['reservas', 'agente'].includes(a.p_alcance)) return { data: { error: 'credencial_invalida' }, error: null };
      const rol = verificar(a.p_secreto, a.p_alcance); if (!rol) return { data: { error: 'credencial_invalida' }, error: null };
      const resultado = a.p_items.map(it => it.descartar ? { guardada: false, motivo: it.descartar } : it.por_confirmar ? { guardada: false, por_confirmar: true, motivo: it.motivo } : { guardada: true, tabla: it.tabla });
      escrituras.push({ nombre, rol, items: a.p_items }); return { data: { resultado }, error: null };
    }
    if (nombre === 'ingresar_posicion') {
      const rol = verificar(a.p_secreto, 'posicion'); if (!rol) return { data: 'credencial_invalida', error: null };
      if (!a.p_capturada_en) return { data: 'descartado', error: null };
      escrituras.push({ nombre, rol, args: a }); return { data: respuestaPosicion, error: null };
    }
    return { data: null, error: { message: 'rpc desconocida: ' + nombre } };
  };
  return { rpc, escrituras, revocar: s => vivas.delete(s), verificar };
}
