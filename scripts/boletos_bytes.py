# Archivos mínimos válidos para las pruebas de boletos (sin datos de nadie). Sin comprobaciones propias: lo importan otras pruebas.
import struct, zlib
PDF = b'%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n'
def _ch(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
PNG = b'\x89PNG\r\n\x1a\n' + _ch(b'IHDR', struct.pack('>IIBBBBB', 8, 8, 8, 2, 0, 0, 0)) + _ch(b'IDAT', zlib.compress(b''.join(b'\0' + b'\x20\x60\xa0' * 8 for _ in range(8)))) + _ch(b'IEND', b'')
