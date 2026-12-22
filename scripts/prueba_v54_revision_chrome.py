#!/usr/bin/env python3
"""Fallas vistas al recorrer la app a mano: «Cerrar» del asistente con una propuesta a medias, «Todavía no hay tareas» con una tarea arriba y la hora del encuentro.
Uso: BASE=http://localhost:8470 python3 scripts/prueba_v54_revision_chrome.py"""
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8470'); n, mal = 0, 0
def ok(q, c, x=''):
    global n, mal
    if c: n += 1
    else: mal += 1
    print(('  ✓ ' if c else '  ✗ ') + q + ('' if c else f'   {str(x)[:300]}'))
with sync_playwright() as p:
    b = p.chromium.launch()
    for idi in ('es', 'en'):
        for ancho in (320, 390):
            q = f'{idi} {ancho}'; c = b.new_context(viewport={'width': ancho, 'height': 740}, locale='es-MX' if idi == 'es' else 'en-US', has_touch=True, service_workers='block'); pg = c.new_page(); er = []; pg.on('pageerror', lambda e: er.append(str(e)))
            pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#cab-dia .linea-dia', timeout=20000)
            t = pg.inner_text('#cab-dia .linea-dia'); ok(f'{q}: la hora del encuentro se dice como plan', ('cita a las' if idi == 'es' else 'meet-up at') in t, t)
            pg.evaluate("document.querySelector('#h-as').click()"); pg.fill('#as-t', '¿qué falta?' if idi == 'es' else 'what is left?'); pg.click('#as-ir'); pg.wait_for_selector('#as-r [data-cf=h]')
            pg.click('#dlg-f .dos button[value=no]'); pg.wait_for_timeout(300)
            ok(f'{q}: «Cerrar» cierra aunque una propuesta no tenga hora', not pg.evaluate("document.querySelector('#dlg').open"))
            if pg.evaluate("document.querySelector('#dlg').open"): pg.keyboard.press('Escape')
            pg.evaluate("document.querySelector('[data-t=falta], [data-tab=falta]')?.click()"); pg.wait_for_selector('#t-falta .impide-viaje'); t = pg.inner_text('#t-falta')
            ok(f'{q}: con una tarea arriba no dice que no hay tareas', ('Todavía no hay tareas' if idi == 'es' else 'No tasks yet') not in t); ok(f'{q}: sin errores de página', not er, er); c.close()
    b.close()
print(f'{n} bien, {mal} fallas'); sys.exit(1 if mal else 0)
