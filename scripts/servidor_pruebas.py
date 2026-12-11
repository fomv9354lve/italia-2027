# Servidor estático para las pruebas: igual que `python3 -m http.server`, pero con una cola de espera de 128 conexiones en vez de 5.
# Con la cola de 5, una ráfaga de módulos del navegador desborda la cola y macOS rechaza conexiones: la app se queda sin un módulo y no arranca.
import sys, http.server, functools
class Servidor(http.server.ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True
puerto = int(sys.argv[1]) if len(sys.argv) > 1 else 8767
raiz = sys.argv[2] if len(sys.argv) > 2 else '.'
Servidor(('127.0.0.1', puerto), functools.partial(http.server.SimpleHTTPRequestHandler, directory=raiz)).serve_forever()
