#!/usr/bin/env python3
"""Prueba de web/offline/boletos.js y web/boletos_ui.js con Chromium real (Playwright).
Uso: nice -n 15 python3 scripts/prueba_boletos.py
Corre los casos, luego rompe la separación por identidad (sirviendo al navegador una copia alterada del módulo, SIN tocar el archivo
real) y comprueba que los casos fallan."""
import os, sys, zlib, struct, base64, shutil, subprocess, threading, tempfile, functools, http.server, socketserver
from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MOD = os.path.join(RAIZ, 'web/offline/boletos.js')
PDF = b'%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n' + bytes(range(256)) * 40
def png():
    w = h = 16; raw = b''.join(b'\x00' + b''.join(bytes([x * 15, y * 15, 120]) for x in range(w)) for y in range(h))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
IMG = png()
b64 = lambda b: base64.b64encode(b).decode()

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def servir():
    socketserver.TCPServer.request_queue_size = 128  # el navegador pide decenas de archivos a la vez; con 5 en espera, macOS corta conexiones
    s = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=RAIZ)); threading.Thread(target=s.serve_forever, daemon=True).start(); return s

GUARDA = """async ([u, id, d, titulo, b64, tipo]) => { await B.abrirBoletos(u);
  const a = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  return await B.guardarBoleto({ reserva_id: id, d, titulo, archivo: new Blob([a], { type: tipo }), tipo }); }"""
INTENTA = """async ([u, id, tipo, n]) => { await B.abrirBoletos(u);
  try { await B.guardarBoleto({ reserva_id: id, d: 4, titulo: 'x', archivo: new Blob([Uint8Array.from({ length: n }, (_, i) => i < 5 ? '%PDF-'.charCodeAt(i) : i >= n - 5 ? '%%EOF'.charCodeAt(i - n + 5) : 0)], { type: tipo }), tipo }); return 'ACEPTADO'; } catch (e) { return e.message; } }"""

def casos(url, mutar=None):
    r = []; ok = lambda n, c, det='': (r.append((n, bool(c), det)))
    dirp = tempfile.mkdtemp(prefix='bol_')
    with sync_playwright() as p:
        lanza = lambda: p.chromium.launch_persistent_context(dirp, headless=True)
        def con_ruta(c):
            if mutar: c.route('**/web/offline/boletos.js', lambda ru: ru.fulfill(body=mutar(open(MOD).read()), content_type='text/javascript'))
            return c
        ctx = con_ruta(lanza()); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(url); pg.wait_for_function('window.listo')
        ra = pg.evaluate(GUARDA, ['A', 'r1', 3, 'Tren Roma', b64(PDF), 'application/pdf'])
        rb = pg.evaluate(GUARDA, ['A', 'r2', 3, 'Entrada', b64(IMG), 'image/png'])
        ok('guardar PDF e imagen', ra['bytes'] == len(PDF) and rb['bytes'] == len(IMG), f"{ra['bytes']}/{rb['bytes']} bytes")
        ok('estaGuardado y listar por día', pg.evaluate("async()=>[await B.estaGuardado('r1'), await B.estaGuardado('zz'), (await B.listarBoletos({d:3})).length, (await B.listarBoletos({d:9})).length]") == [True, False, 2, 0])
        # cerrar «la app»: se cierra el contexto completo y se relanza con el mismo perfil
        ctx.close()
        ctx = con_ruta(lanza()); pg = ctx.new_page(); pg.goto(url); pg.wait_for_function('window.listo')
        otra = ctx.new_page(); otra.goto(url); otra.wait_for_function('window.listo'); pg.close()
        ctx.set_offline(True)
        falla_red = otra.evaluate("fetch('/web/offline/boletos.js?n='+Math.random(),{cache:'no-store'}).then(()=>false,()=>true)")
        ok('sin red de verdad (fetch falla)', falla_red)
        otra.evaluate("B.abrirBoletos('A')")
        for id, orig in (('r1', PDF), ('r2', IMG)):
            ok(f'offline tras cerrar app: {id} byte por byte', otra.evaluate(f"bytesDe('{id}')") == b64(orig))
        ok('URL es blob:', otra.evaluate("B.abrirBoleto('r1')").startswith('blob:'))
        # identidades
        otra.evaluate("B.abrirBoletos('B')")
        ok('usuario B no ve los de A', otra.evaluate("async()=>[(await B.listarBoletos({})).length, await B.estaGuardado('r1'), await B.abrirBoleto('r1')]") == [0, False, None])
        otra.evaluate("B.abrirBoletos('A')")
        ok('A sigue viendo los suyos', otra.evaluate("async()=>(await B.listarBoletos({})).length") == 2)
        otra.evaluate("B.cerrarBoletos()")
        ok('tras cerrarBoletos A no se lista ni abre', otra.evaluate("async()=>[(await B.listarBoletos({})).length, await B.estaGuardado('r1'), await B.abrirBoleto('r1')]") == [0, False, None])
        otra.evaluate("B.abrirBoletos('A')")
        ok('cerrar no borró: A los recupera', otra.evaluate("async()=>(await B.listarBoletos({})).length") == 2)
        ctx.set_offline(False)
        m1 = otra.evaluate(INTENTA, ['A', 'm', 'text/html', 10]); ok('tipo no permitido rechazado', m1 != 'ACEPTADO' and 'no permitido' in m1, m1)
        m2 = otra.evaluate(INTENTA, ['A', 'g', 'application/pdf', 15 * 1024 * 1024 + 1]); ok('más de 15 MB rechazado', m2 != 'ACEPTADO' and '15 MB' in m2, m2)
        m3 = otra.evaluate(INTENTA, ['A', 'g', 'application/pdf', 15 * 1024 * 1024]); ok('exactamente 15 MB aceptado', m3 == 'ACEPTADO', m3)
        pe = otra.evaluate("async()=>await B.pedirPersistencia()"); ok('pedirPersistencia devuelve forma', set(pe) == {'persistente', 'usado', 'cuota'}, str(pe))
        sin = otra.evaluate("async()=>{const o=navigator.storage; Object.defineProperty(navigator,'storage',{value:undefined,configurable:true}); const r=await B.pedirPersistencia(); return r}")
        ok('pedirPersistencia sin API no lanza', sin == {'persistente': False, 'usado': 0, 'cuota': 0}, str(sin))
        sin_cierre = otra.evaluate("""async () => { await B.abrirBoletos('A'); const a = new Uint8Array(4000).fill(7); [...'%PDF-1.4'].forEach((c, i) => a[i] = c.charCodeAt(0));
          try { await B.guardarBoleto({ reserva_id: 'cortado', d: 4, titulo: 'x', archivo: new Blob([a], { type: 'application/pdf' }), tipo: 'application/pdf' }); return 'ACEPTADO'; } catch (e) { return e.message; } }""")
        ok('R6-3: un PDF con cabecera pero sin cierre se rechaza como dañado', 'dañado' in sin_cierre, sin_cierre)
        # Carreras de cuenta (Codex, 9-dic): cambiar A→B con la operación pendiente no mezcla cuentas
        r1 = otra.evaluate("""async () => { await B.abrirBoletos('A'); let libera; const puerta = new Promise(x => libera = x);
          const archivo = { size: 5, type: 'application/pdf', arrayBuffer: async () => { await puerta; return new Uint8Array([1, 2, 3, 4, 5]).buffer; } };
          const p = B.guardarBoleto({ reserva_id: 'carrera', d: 4, titulo: 'x', archivo, tipo: 'application/pdf' }).then(() => 'GUARDADO', e => e.name);
          await B.abrirBoletos('B'); libera(); const res = await p;
          const enB = (await B.listarBoletos({})).map(x => x.reserva_id), keyB = await B.estaGuardado('carrera');
          await B.abrirBoletos('A'); return [res, enB, keyB, await B.estaGuardado('carrera')]; }""")
        ok('guardar: A→B durante arrayBuffer() aborta y no escribe en ninguna cuenta', r1 == ['CuentaCambio', [], False, False], str(r1))
        r2 = otra.evaluate("async () => { await B.abrirBoletos('A'); const p = B.listarBoletos({}); B.abrirBoletos('B'); const res = await p; await B.abrirBoletos('A'); return res.length; }")
        ok('listar: A→B a mitad de la operación no devuelve boletos de A', r2 == 0, str(r2))
        r3 = otra.evaluate("async () => { await B.abrirBoletos('A'); const p = B.abrirBoleto('r1'); B.abrirBoletos('B'); const res = await p; await B.abrirBoletos('A'); return res; }")
        ok('abrir: A→B a mitad de la operación no entrega URL', r3 is None, str(r3))
        r4 = otra.evaluate("async () => { await B.abrirBoletos('A'); const p = B.estaGuardado('r1'); B.abrirBoletos('B'); const res = await p; await B.abrirBoletos('A'); return res; }")
        ok('estaGuardado: A→B a mitad de la operación dice no', r4 is False, str(r4))
        r5 = otra.evaluate("async () => { await B.abrirBoletos('A'); const p = B.borrarBoleto('r1').then(() => 'BORRADO', e => e.name); B.abrirBoletos('B'); const res = await p; await B.abrirBoletos('A'); return [res, await B.estaGuardado('r1')]; }")
        ok('borrar: A→B a mitad de la operación no borra nada', r5 == ['CuentaCambio', True], str(r5))
        h = otra.evaluate("""UI.boletosHTML({items:[{reserva_id:'<img src=x onerror=alert(1)>', titulo:'"><script>alert(1)</script>', guardado:true, bytes:5}], aviso:true})""")
        ok('título malicioso escapado', '<script>' not in h and '<img src=x' not in h and '&lt;script&gt;' in h)
        ok('estado honesto: guardado solo si se confirma', 'Guardado en este' not in otra.evaluate("UI.boletosHTML({items:[{reserva_id:'a',titulo:'t',guardado:false}]})"))
        # UI real con carga por input
        otra.evaluate("B.cerrarBoletos()")
        otra.evaluate("UI.montarBoletos(document.getElementById('c'), {usuario_id:'U', d:5, reservas:[{id:'t1', titulo:'<b>Tren</b>'}]})")
        otra.wait_for_selector('input[data-bol-archivo]'); otra.set_input_files('input[data-bol-archivo]', files=[{'name': 'b.pdf', 'mimeType': 'application/pdf', 'buffer': PDF}])
        otra.wait_for_selector('.bol-abrir'); otra.click('.bol-abrir'); otra.wait_for_selector('.bol-visor iframe')
        ok('UI: guardar y abrir visor', 'Guardado en este' in otra.inner_text('.bol') or 'Saved on this' in otra.inner_text('.bol'))
        ok('sin errores de página', not errs, str(errs))
        ctx.close()
    shutil.rmtree(dirp, ignore_errors=True); return r

def correr(etq, mutar=None):
    srv = servir(); url = f'http://127.0.0.1:{srv.server_address[1]}/scripts/fixtures/boletos_prueba.html'
    try: r = casos(url, mutar)
    finally: srv.shutdown()
    print(f'--- {etq} ---')
    for n, c, d in r: print(('  ok  ' if c else '  FALLA ') + n + (f'  [{d}]' if d else ''))
    return [n for n, c, _ in r if not c]

if __name__ == '__main__':
    f = correr('normal')
    s = open(MOD).read(); assert "const dueno = () => usuario;" in s
    roto = correr('separación rota a propósito', lambda t: t.replace("const dueno = () => usuario;", "const dueno = () => (usuario == null ? null : 'COMUN');"))
    print('--- resumen ---'); print('normal, fallas:', f or 'ninguna'); print('roto (rotura a propósito: ESPERADO que falle; la prueba pasa si falla), falló en', len(roto), 'casos:', roto)
    sys.exit(0 if (not f and roto) else 1)
