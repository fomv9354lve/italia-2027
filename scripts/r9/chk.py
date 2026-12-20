# Marcador de comprobaciones de la suite «Road to 9.0» (gemelo de chk.mjs). Salida: líneas «R9 <ESTADO> <ID> | nombre | detalle».
import re, sys
bien = fallas = no_corridas = 0
def _lin(est, i, n, extra=''): print(f"R9 {est} {i} | {n} | {re.sub(chr(10)+'|\\s+', ' ', str(extra))[:420]}", flush=True)
def chk(i, nombre, cond, extra=''):
    global bien, fallas
    if cond: bien += 1; print('  ✓', i, nombre); _lin('PASS', i, nombre)
    else: fallas += 1; print('  ✗', i, nombre, '|', str(extra)[:300]); _lin('FAIL', i, nombre, extra)
def no_corrida(i, nombre, motivo):
    global no_corridas
    no_corridas += 1; print('  -', i, nombre, '| NOT_RUN:', motivo); _lin('NOT_RUN', i, nombre, motivo)
def bloqueada(i, nombre, motivo):
    global no_corridas
    no_corridas += 1; print('  -', i, nombre, '| BLOCKED:', motivo); _lin('BLOCKED', i, nombre, motivo)
def seguro(i, nombre, f):
    try:
        r = f(); chk(i, nombre, bool(r[0]) if isinstance(r, tuple) else bool(r), r[1] if isinstance(r, tuple) else '')
    except Exception as e: chk(i, nombre, False, 'excepción: ' + str(e)[:250])
def fin():
    print(f'\n{bien} bien, {fallas} fallas, {no_corridas} no corridas', flush=True)
    if fallas: sys.exit(1)  # ARQ-01: una falla sale con código 1
