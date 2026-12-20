#!/usr/bin/env python3
"""Respaldo y restauración de los DATOS de la base (v53, criterio «poder regresar atrás»). No se conecta a nada: solo arma SQL y compara archivos.
El esquema no se respalda aquí: se reconstruye con supabase/schema.sql y supabase/migraciones/ en el orden de scripts/desplegar.sh.
Las cuentas (auth.users) no se restauran: el respaldo solo guarda de ellas id, correo y fechas, para comprobar que siguen siendo las mismas.

Uso:
  python3 scripts/respaldo.py consulta-tablas            SQL (solo lectura) que lista las tablas de public
  python3 scripts/respaldo.py consulta t1,t2,...         SQL (solo lectura) que devuelve una fila por tabla: tabla, filas, datos (jsonb)
                                                         Se corre en el editor SQL del panel y se exporta como JSON: ese archivo es el respaldo.
  python3 scripts/respaldo.py revisar RESPALDO.json      Comprueba que el archivo está entero (filas declaradas = filas guardadas)
  python3 scripts/respaldo.py restaurar RESPALDO.json    Escribe en la salida el SQL que deja las tablas de public como en el respaldo, en UNA transacción.
                                                         Se canaliza a psql de la base de destino. Borra lo que haya en esas tablas: va solo con OK del organizador.
  python3 scripts/respaldo.py comparar A.json B.json     Compara dos respaldos fila por fila (sale 1 si difieren). Sirve para el ensayo: restaurar, volver a respaldar, comparar.

El respaldo contiene datos privados: vive fuera del repositorio (docs/respaldos/) y el SQL de «restaurar» no se guarda en disco, se canaliza.
"""
import json, re, secrets, sys

NO_RESTAURAR = {'auth.users'}
IDENT = re.compile(r'^[a-z_][a-z0-9_]*$')


def cargar(ruta):
    filas = json.load(open(ruta, encoding='utf-8'))
    out = {}
    for r in filas:
        d = r['datos']
        if isinstance(d, str): d = json.loads(d)
        out[r['tabla']] = {'filas': int(r['filas']), 'datos': d or []}
    return out


def consulta_tablas():
    return ("select string_agg(table_name, ',' order by table_name) as tablas, count(*) as n\n"
            "from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE';")


def consulta(tablas):
    for t in tablas:
        if not IDENT.match(t): sys.exit(f'nombre de tabla no válido: {t!r}')
    partes = [f"select '{t}' as tabla, (select count(*) from public.{t}) as filas, (select coalesce(jsonb_agg(x), '[]'::jsonb) from public.{t} x) as datos" for t in tablas]
    partes.append("select 'auth.users', (select count(*) from auth.users), (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'email', email, 'created_at', created_at, 'last_sign_in_at', last_sign_in_at)), '[]'::jsonb) from auth.users)")
    return '\nunion all\n'.join(partes) + ';'


def revisar(resp):
    mal = [t for t, v in resp.items() if v['filas'] != len(v['datos'])]
    for t, v in sorted(resp.items()): print(f"{t:22} filas={v['filas']:>6} guardadas={len(v['datos']):>6} {'ok' if t not in mal else 'DISTINTO'}")
    print(f'tablas: {len(resp)} · con conteo distinto: {len(mal)}')
    return 1 if mal else 0


def restaurar(resp):
    tablas = sorted(t for t in resp if t not in NO_RESTAURAR)
    for t in tablas:
        if not IDENT.match(t): sys.exit(f'nombre de tabla no válido en el respaldo: {t!r}')
    w = sys.stdout.write
    w('-- Restauración de datos de public desde un respaldo. Una sola transacción: o entra todo o no cambia nada.\n')
    w('\\set ON_ERROR_STOP on\nbegin;\n')
    w("set local session_replication_role = replica; -- sin disparadores ni llaves foráneas mientras se carga (la bitácora y los sellos de edición no se reescriben)\n")
    w('create temp table _respaldo (tabla text primary key, filas int not null, datos jsonb not null) on commit drop;\n')
    for t in tablas:
        cuerpo = json.dumps(resp[t]['datos'], ensure_ascii=False)
        marca = 'r' + secrets.token_hex(8)
        while f'${marca}$' in cuerpo: marca = 'r' + secrets.token_hex(8)
        w(f"insert into _respaldo values ('{t}', {resp[t]['filas']}, ${marca}${cuerpo}${marca}$::jsonb);\n")
    w(r"""
do $restaura$
declare r record; cols text; n int; s text; faltan text;
begin
  -- Antes de borrar nada: toda tabla del respaldo tiene que existir en el destino.
  select string_agg(tabla, ', ') into faltan from _respaldo where to_regclass('public.' || quote_ident(tabla)) is null;
  if faltan is not null then raise exception 'el destino no tiene estas tablas del respaldo: %', faltan; end if;
  -- Y toda columna con datos en el respaldo tiene que existir en el destino: si no, ese dato se perdería en silencio.
  select string_agg(distinct b.tabla || '.' || k.col, ', ') into faltan
    from _respaldo b cross join lateral jsonb_array_elements(b.datos) e(fila) cross join lateral jsonb_each(e.fila) k(col, val)
   where k.val <> 'null'::jsonb
     and not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = b.tabla and c.column_name = k.col);
  if faltan is not null then raise exception 'el destino no tiene estas columnas que el respaldo trae con datos: %', faltan; end if;
  for r in select * from _respaldo order by tabla loop
    execute format('truncate table public.%I cascade', r.tabla);
  end loop;
  for r in select * from _respaldo order by tabla loop
    -- Solo columnas que existen hoy y no son generadas: una columna nueva del esquema toma su valor por omisión.
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
      from information_schema.columns where table_schema = 'public' and table_name = r.tabla and is_generated = 'NEVER';
    execute format('insert into public.%I (%s) overriding system value select %s from jsonb_populate_recordset(null::public.%I, $1)', r.tabla, cols, cols, r.tabla) using r.datos;
    execute format('select count(*) from public.%I', r.tabla) into n;
    if n <> r.filas then raise exception 'tabla %: el respaldo declara % filas y quedaron %', r.tabla, r.filas, n; end if;
    raise notice 'restaurada % (% filas)', r.tabla, n;
  end loop;
  -- Las secuencias quedan por encima del mayor valor cargado.
  for r in select c.table_name, c.column_name, pg_get_serial_sequence('public.' || quote_ident(c.table_name), c.column_name) as seq
             from information_schema.columns c join _respaldo b on b.tabla = c.table_name where c.table_schema = 'public' loop
    if r.seq is not null then
      execute format('select setval(%L, greatest((select coalesce(max(%I), 0) from public.%I), 1))', r.seq, r.column_name, r.table_name) into s;
    end if;
  end loop;
end $restaura$;
commit;
""")
    return 0


def comparar(a, b):
    dif = 0
    for t in sorted(set(a) | set(b)):
        if t not in a or t not in b:
            print(f'{t:22} solo en {"A" if t in a else "B"}'); dif += 1; continue
        # Una columna que solo existe en B y está vacía en todas sus filas es una columna nueva del esquema: no es una diferencia de datos.
        ca = set().union(*[set(f) for f in a[t]['datos']]) if a[t]['datos'] else set()
        nuevas = sorted(k for k in (set().union(*[set(f) for f in b[t]['datos']]) if b[t]['datos'] else set()) - ca if all(f.get(k) is None for f in b[t]['datos']))
        clave = lambda fila: json.dumps({k: v for k, v in fila.items() if k not in nuevas}, sort_keys=True, ensure_ascii=False)
        fa, fb = sorted(map(clave, a[t]['datos'])), sorted(map(clave, b[t]['datos']))
        if fa == fb: print(f'{t:22} igual ({len(fa)} filas)' + (f' · columnas nuevas vacías en B: {", ".join(nuevas)}' if nuevas else ''))
        else:
            sa, sb = set(fa), set(fb); dif += 1
            print(f'{t:22} DISTINTA: {len(fa)} filas en A, {len(fb)} en B, {len(sa - sb)} solo en A, {len(sb - sa)} solo en B')
    print(f'tablas con diferencias: {dif}')
    return 1 if dif else 0


def main(a):
    if len(a) == 1 and a[0] == 'consulta-tablas': print(consulta_tablas()); return 0
    if len(a) == 2 and a[0] == 'consulta': print(consulta([t.strip() for t in a[1].split(',') if t.strip()])); return 0
    if len(a) == 2 and a[0] == 'revisar': return revisar(cargar(a[1]))
    if len(a) == 2 and a[0] == 'restaurar':
        resp = cargar(a[1])
        if any(v['filas'] != len(v['datos']) for v in resp.values()): sys.exit('el respaldo está incompleto: corre «revisar» y no lo restaures')
        return restaurar(resp)
    if len(a) == 3 and a[0] == 'comparar': return comparar(cargar(a[1]), cargar(a[2]))
    print(__doc__); return 2


if __name__ == '__main__': sys.exit(main(sys.argv[1:]))
