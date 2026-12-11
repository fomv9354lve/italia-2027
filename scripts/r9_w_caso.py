# Caso sintético de To do (Road to 9.0, w_todo_trip): las diez tareas del caso, más actividades con boleto detectado por la sede. Teo y Mia, viaje de la demo (mayo de 2032).
import json
def caso():
    plan = [
        {'id': 'w-col', 'd': 4, 'h': '09:30', 'quien': 'ambos', 'txt': 'Coliseo, Foro Romano y Palatino', 'dur_min': 180},
        {'id': 'w-bor', 'd': 5, 'h': '17:00', 'quien': 'ambos', 'txt': 'Galleria Borghese', 'dur_min': 120, 'boleto_obligatorio': True},
        {'id': 'w-vat', 'd': 6, 'h': '08:30', 'quien': 'ambos', 'txt': 'Museos Vaticanos y Capilla Sixtina', 'dur_min': 180, 'boleto_obligatorio': True},
        {'id': 'w-uff', 'd': 11, 'h': '09:00', 'quien': 'ambos', 'txt': 'Galería Uffizi', 'dur_min': 150},
        {'id': 'w-aca', 'd': 12, 'h': '09:00', 'quien': 'ambos', 'txt': "Galleria dell'Accademia (David)", 'dur_min': 90},
        {'id': 'w-bie', 'd': 16, 'h': '10:00', 'quien': 'ambos', 'txt': 'Bienal de Venecia', 'dur_min': 180, 'boleto_obligatorio': True},
    ]
    t = lambda i, txt, en, **k: {'id': i, 'txt': txt, 'txt_en': en, 'hecho': False, 'dueno': 'osv', **k}
    tareas = [
        t('w-t1', 'Reservar hotel en Roma', 'Book a hotel in Rome'), t('w-t2', 'Reservar hotel en Nápoles', 'Book a hotel in Naples'), t('w-t3', 'Reservar hotel en Florencia', 'Book a hotel in Florence'),
        t('w-t4', 'Comprar tren Roma a Nápoles', 'Buy the train Rome to Naples'), t('w-t5', 'Comprar boletos Galleria Borghese', 'Buy tickets Galleria Borghese'), t('w-t6', 'Comprar boletos Museos Vaticanos', 'Buy tickets Vatican Museums'),
        t('w-t7', 'Comprar boletos de la Bienal el 17 de mayo', 'Buy Biennale tickets on May 17', fecha='2032-05-17'),
        t('w-t8', 'Revisar visa de Estados Unidos (escala en JFK)', 'Check the US visa (layover at JFK)'), t('w-t9', 'Revisar ETIAS en marzo', 'Check ETIAS in March'), t('w-t10', 'Comprar adaptador de enchufe', 'Buy a plug adapter'),
    ]
    return {'plan': plan, 'tareas': tareas}
if __name__ == '__main__': print(json.dumps(caso()))
