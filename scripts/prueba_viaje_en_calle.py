"""Regresiones de coordinación. Servir el proyecto en BASE y ejecutar con Playwright."""
import os
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:8728")
fallas = []
hechas = 0

def comprobar(nombre, resultado):
    global hechas
    hechas += 1
    print(("✓ " if resultado else "✗ ") + nombre)
    if not resultado:
        fallas.append(nombre)

with sync_playwright() as pw:
    navegador = pw.chromium.launch()
    ctx = navegador.new_context(timezone_id="America/Toronto", locale="en-CA", service_workers="block")
    ctx.route("**/*", lambda r: r.continue_() if urlparse(r.request.url).netloc == urlparse(BASE).netloc else r.abort())
    pg = ctx.new_page()
    pg.clock.set_fixed_time("2032-05-05T22:30:00Z")
    pg.goto(BASE + "/web/?demo")
    pg.wait_for_selector("#dias .on")
    comprobar("Roma ya es 6 de mayo a las 00:30", pg.locator("#dias .on").get_attribute("data-d") == "6" and "00:30" in pg.locator(".hj-ahora").inner_text())
    pg.clock.set_fixed_time("2032-05-06T10:00:00Z")  # el mismo día 6, antes del reencuentro: «voy tarde» solo existe el día en curso
    pg.click('#dias [data-d="6"]')  # día 6 de la demo: separación y reencuentro (café a las 16:30)
    ctx.set_offline(True)
    pg.click('[data-re="tarde"][data-min="10"]')
    pg.click('.re-confirma [data-re="si"]')  # ola 1 (LED-034): el primer toque pregunta; el aviso sale al confirmar
    pg.wait_for_selector("#pendientes:visible")
    # el bloque de reencuentro dice el estado real (tras la espera de envío, hasta 8 s) en .re-estado; la pastilla dice «Pending (N)»
    pg.wait_for_function("document.querySelector('.re-estado')?.textContent.includes('Pending to send')", timeout=15000)
    comprobar("Voy tarde sin cobertura comunica que la nueva hora sigue pendiente", "Pending to send" in pg.inner_text(".re-estado") and "Pending (" in pg.inner_text("#pendientes") and "16:40" in pg.inner_text(".paso.reenc"))
    ctx.set_offline(False)
    pg.wait_for_selector("#pendientes", state="hidden")
    pg.click('#dias [data-d="3"]')  # el único slot de comer de la demo es el del día 3 (cena)
    pg.click('[data-t="comer"]')
    pg.evaluate("""() => {
        const {E, pintar} = window.__it27;
        E.acuerdos = ['elige', 'veto', 'empate'].map(id => ({id, texto:id, lau:false, osv:true}));
        const s = E.slots[0], l = E.candidatas.find(c => c.slot_id === s.id).lugar_id;
        E.votos = ['lau', 'osv'].map(rol => ({slot_id:s.id, lugar_id:l, rol, valor:'si'}));
        E.votos_enviados = E.votos.map(({slot_id, rol}) => ({slot_id, rol}));
        pintar();
    }""")
    comprobar("Con votos coincidentes y reglas pendientes, el resultado sigue como propuesta", "propos" in pg.inner_text(".nota-reglas").lower() and not pg.locator('[data-acc="elegir"]').count())
    pg.evaluate("window.__it27.E.acuerdos.forEach(a => a.lau = true); window.__it27.pintar()")
    comprobar("Con reglas aceptadas y los mismos votos, se puede elegir", pg.locator('[data-acc="elegir"]').count() == 1)
    navegador.close()

print(f"{hechas} comprobaciones, {len(fallas)} fallas")
raise SystemExit(bool(fallas))
