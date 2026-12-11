#!/bin/bash
# Corredor de la suite «Road to 9.0»: corre todas las pruebas prueba_r9_*, de a una y con nice -n 15, y deja resumen.txt (una línea por ID: PASS, FAIL, NOT_RUN o BLOCKED).
# Uso: bash scripts/r9/correr.sh <carpeta_de_salida> <puerto>      (la copia de la app es la carpeta que contiene scripts/; si el puerto no responde, el corredor
# levanta scripts/servidor_pruebas.py en ese puerto y detiene SOLO ese proceso al terminar). La base local (Docker) debe estar arriba para prueba_r9_base_local.py.
set -u
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"; SAL="${1:-$RAIZ/evidencia_r9}"; PUERTO="${2:-8807}"; mkdir -p "$SAL"; : > "$SAL/todo.log"
PID=""
if ! curl -s -o /dev/null "http://localhost:$PUERTO/web/"; then nice -n 15 python3 "$RAIZ/scripts/servidor_pruebas.py" "$PUERTO" "$RAIZ" > "$SAL/servidor.log" 2>&1 & PID=$!; sleep 1; fi
cd "$RAIZ"
for f in prueba_r9_dinero.mjs prueba_r9_reglas.mjs prueba_r9_asistente.mjs; do echo "== $f" | tee -a "$SAL/todo.log"; nice -n 15 node "scripts/$f" > "$SAL/$f.log" 2>&1; echo "exit $?" >> "$SAL/$f.log"; tail -2 "$SAL/$f.log" | head -1 | tee -a "$SAL/todo.log"; done
echo "== prueba_r9_pantalla.py" | tee -a "$SAL/todo.log"; BASE="http://localhost:$PUERTO" nice -n 15 python3 scripts/prueba_r9_pantalla.py > "$SAL/prueba_r9_pantalla.py.log" 2>&1; tail -1 "$SAL/prueba_r9_pantalla.py.log" | tee -a "$SAL/todo.log"
echo "== prueba_r9_base_local.py" | tee -a "$SAL/todo.log"; nice -n 15 python3 scripts/prueba_r9_base_local.py "$RAIZ" > "$SAL/prueba_r9_base_local.py.log" 2>&1; tail -1 "$SAL/prueba_r9_base_local.py.log" | tee -a "$SAL/todo.log"
[ -n "$PID" ] && kill "$PID" 2>/dev/null
python3 - "$SAL" <<'PY'
import glob, os, re, sys
sal = sys.argv[1]; por = {}; filas = []
for f in sorted(glob.glob(os.path.join(sal, 'prueba_r9_*.log'))):
    for l in open(f, encoding='utf-8', errors='replace'):
        m = re.match(r'R9 (PASS|FAIL|NOT_RUN|BLOCKED) (T\d\d) \| (.*?) \| (.*)$', l.rstrip('\n'))
        if m: por.setdefault(m.group(2), []).append((m.group(1), m.group(3), m.group(4), os.path.basename(f)))
out = []
for i in range(1, 37):
    k = f'T{i:02d}'; xs = por.get(k, [])
    if not xs: out.append(f'{k} NOT_RUN sin comprobación escrita en la suite'); continue
    n = {e: sum(1 for x in xs if x[0] == e) for e in ('PASS', 'FAIL', 'NOT_RUN', 'BLOCKED')}
    est = 'FAIL' if n['FAIL'] else 'BLOCKED' if n['BLOCKED'] and not n['PASS'] else 'NOT_RUN' if (n['NOT_RUN'] or n['BLOCKED']) else 'PASS'
    pri = next((x for x in xs if x[0] == est), None) or xs[0]
    motivo = (pri[1] + ' | ' + pri[2])[:150] if est != 'PASS' else ''
    out.append(f"{k} {est} ({n['PASS']} bien, {n['FAIL']} fallas, {n['NOT_RUN'] + n['BLOCKED']} no corridas) {motivo}".rstrip())
open(os.path.join(sal, 'resumen.txt'), 'w', encoding='utf-8').write('\n'.join(out) + '\n'); print('\n'.join(out))
PY
