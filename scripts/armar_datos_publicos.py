#!/usr/bin/env python3
"""Arma web/datos_publicos.js: los datos PÚBLICOS que la app necesita además del transporte.

Por qué existe: el paquete que se publica solo lleva web/ (código y estáticos) y un único archivo de datos (transporte oficial).
Lo que la app lea de datos/ con fetch no llega al sitio publicado. Igual que la muestra de la demo (web/muestra.js), lo público
que hace falta viaja como módulo de web/, y así también queda en la caché del service worker desde la primera carga.

Qué entra (y solo esto):
  - ESTACIONES: datos/estaciones.json (estaciones de tren con coordenadas de OpenStreetMap).
  - ENTRADAS: de datos/entradas_oficial.json, por sede, solo quién vende, dónde y la regla de apertura de venta.
    El día y la hora del plan, las fechas calculadas para el viaje, las notas y los trenes NO entran: dicen el itinerario.
  - GMAIL_GS: web/gmail_reservas.gs.txt, la plantilla de Apps Script que la app copia al portapapeles (código, sin datos de nadie).

Uso:
  python3 scripts/armar_datos_publicos.py              escribe web/datos_publicos.js
  python3 scripts/armar_datos_publicos.py --comprobar  no escribe; termina con 1 si el archivo no está al día
"""
import json, os, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESTINO = os.path.join(RAIZ, 'web', 'datos_publicos.js')
# v53 (DAT-05): 'horario' lleva solo los cierres semanales, con el formato que ya lee reglas.js abre(): {dia: null} = cerrado ese día de la semana
# (lun..dom); sin la clave, no se sabe. Las excepciones (primer lunes del mes, festivos) siguen en el texto de cierres_y_avisos, que no es público.
SEDE_PUBLICO = ('id', 'sede', 'compra_oficial', 'estado', 'venta_desde', 'venta_dias_antes', 'venta_regla', 'venta_fuente', 'venta_consultado', 'horario')


def leer(*ruta):
    return open(os.path.join(RAIZ, *ruta), encoding='utf-8').read()


def armar():
    est = json.loads(leer('datos', 'estaciones.json'))
    ent = json.loads(leer('datos', 'entradas_oficial.json'))
    entradas = {'verificado': ent.get('verificado'), 'sedes': [{k: s[k] for k in SEDE_PUBLICO if k in s} for s in ent.get('sedes', [])]}
    gs = leer('web', 'gmail_reservas.gs.txt')
    j = lambda x: json.dumps(x, ensure_ascii=False, indent=1)
    return ('// GENERADO por scripts/armar_datos_publicos.py a partir de datos/estaciones.json, datos/entradas_oficial.json (solo la parte\n'
            '// pública de cada sede) y web/gmail_reservas.gs.txt. No editar a mano: cambia la fuente y vuelve a correr el script.\n'
            '// Aquí no va nada del itinerario: ni días ni horas del plan, ni fechas calculadas para el viaje.\n'
            f'export const ESTACIONES = {j(est.get("estaciones", []))};\n'
            f'export const ENTRADAS = {j(entradas)};\n'
            f'export const GMAIL_GS = {json.dumps(gs, ensure_ascii=False)};\n')


if __name__ == '__main__':
    nuevo = armar()
    if '--comprobar' in sys.argv:
        viejo = open(DESTINO, encoding='utf-8').read() if os.path.exists(DESTINO) else ''
        if viejo != nuevo:
            print('web/datos_publicos.js NO está al día: corre python3 scripts/armar_datos_publicos.py'); sys.exit(1)
        print('web/datos_publicos.js al día'); sys.exit(0)
    open(DESTINO, 'w', encoding='utf-8').write(nuevo)
    print(f'Escrito {os.path.relpath(DESTINO, RAIZ)} ({len(nuevo)} caracteres)')
