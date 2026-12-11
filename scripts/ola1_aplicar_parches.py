# Aplica PARCHES_TRANSVERSALES.json (ola 1, paquete Más) sobre una copia de la app.
# Cada «viejo» debe aparecer EXACTAMENTE una vez en su archivo; si ya está aplicado («nuevo» presente y «viejo» ausente) lo salta;
# en cualquier otro caso falla sin escribir nada.   Uso: python3 scripts/ola1_aplicar_parches.py [raíz de la copia] [--verificar]
import json, os, sys
raiz = next((a for a in sys.argv[1:] if not a.startswith('--')), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
solo_verificar = '--verificar' in sys.argv
parches = json.load(open(os.path.join(raiz, 'PARCHES_TRANSVERSALES.json'), encoding='utf-8'))
textos = {}; salida = []; errores = []
for i, p in enumerate(parches, 1):
    ruta = os.path.join(raiz, p['archivo']); s = textos.get(ruta) or open(ruta, encoding='utf-8').read()
    n = s.count(p['viejo'])
    if n == 1: textos[ruta] = s.replace(p['viejo'], p['nuevo']); salida.append(f'  {i}. aplicado en {p["archivo"]}')
    elif n == 0 and s.count(p['nuevo']) >= 1: textos[ruta] = s; salida.append(f'  {i}. ya estaba aplicado en {p["archivo"]}')
    else: errores.append(f'  {i}. «{p["viejo"][:60]}» aparece {n} veces en {p["archivo"]} (debe ser 1)')
if errores: print('FALLA: no se escribió nada\n' + '\n'.join(errores)); sys.exit(1)
if not solo_verificar:
    for ruta, s in textos.items(): open(ruta, 'w', encoding='utf-8').write(s)
print('\n'.join(salida)); print('OK' + (' (solo verificación)' if solo_verificar else ''))
