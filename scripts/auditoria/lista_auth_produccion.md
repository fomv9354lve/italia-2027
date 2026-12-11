# B04.3 · Lista de comprobación de la configuración de acceso de producción (solo lectura)

La corre el integrador con el dueño, mirando el panel de Supabase del proyecto (Authentication) o la API de gestión con su autorización.
No se cambia nada: solo se anota lo que hay y se compara con lo esperado. Guardar el resultado como evidencia fechada.

| # | Qué mirar | Valor esperado | Por qué importa |
|---|---|---|---|
| 1 | Registro de usuarios nuevos (Sign ups) | Activo, pero el disparador `t_registro_solo_admitidos` existe en `auth.users` (`select tgname from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal`) | Quien no está en `miembros` no puede crear cuenta |
| 2 | Función `public.registro_solo_admitidos` | Existe y nadie salvo el sistema la ejecuta | El candado |
| 3 | URL del sitio (Site URL) | La dirección publicada de la app | El enlace del correo y el regreso de Google |
| 4 | Redirecciones permitidas (Redirect URLs) | Solo la dirección publicada de la app (sin comodines) | La app manda `emailRedirectTo` con su propia dirección |
| 5 | Caducidad del código de correo (OTP expiry) | 3600 s o menos | Un código viejo no debe servir |
| 6 | Largo del código | 6 dígitos | La app pide 6 |
| 7 | Límite de envío de correos por hora y por IP | Valores bajos y definidos (no «sin límite») | Evita abuso de la cuenta de envío |
| 8 | Confirmar correo (Confirm email) | Activo | `vincular_miembro` exige correo confirmado |
| 9 | Proveedor Google | Activo, con el cliente de Google del proyecto y solo los alcances `email` y `profile` | Mínimo necesario |
| 10 | Caducidad del token de acceso (JWT expiry) | 3600 s por omisión (el límite de la revocación inmediata ya lo cubre `private.sesion_viva()` si la migración r9 está aplicada) | Duración máxima de un token robado |
| 11 | Rotación del token de renovación | Activa, con reutilización detectada | Un token de renovación robado se invalida |
| 12 | Tiempo máximo de sesión y de inactividad | Definidos (si el plan lo permite) | Un teléfono perdido |
| 13 | Migraciones aplicadas | `2026-12-10_registro_solo_admitidos.sql` y `2026-12-10_r9_m_seguridad_cuenta.sql` (columna `base_editado` en las seis tablas; función `borrar_mi_cuenta`) | La app muestra «borrar mi cuenta» solo si la función existe |
| 14 | El correo del segundo viajero | Está en `public.miembros` con el correo EXACTO de la cuenta con la que entrará (B04.12, lo da el dueño) | El candado compara el correo sin mayúsculas, no alias ni puntos |

Resultado: anotar cada fila como «coincide», «difiere (valor)» o «no se pudo leer».
