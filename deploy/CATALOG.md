# Administrar el catálogo

Entra a `https://lunaandroseboutique.store/admin` con el usuario `owner` y la contraseña que elegiste al instalar la tienda. La contraseña no se guarda en GitHub ni debes compartirla en el chat.

## Publicar una prenda

1. En **Publicar una prenda**, escribe un nombre.
2. Elige **Mujer**, **Hombre** o **Niños**.
3. Escribe la descripción. Incluye la talla y el precio como texto, por ejemplo:

   ```text
   Blusa de algodón en color blanco.
   Talla: mediana
   Precio: $250 MXN
   ```

4. Usa **Elegir foto** para seleccionar una imagen JPG, PNG o WebP de menos de 8 MB.
5. Revisa la foto y pulsa **Publicar prenda**.
6. Abre **Ver catálogo** para comprobar el resultado.

Cada publicación tiene una foto. Puedes repetir estos pasos para publicar más prendas. No hay selectores de talla, carrito ni pagos en línea. WhatsApp continúa desactivado.

Las fotos y las descripciones se guardan en el volumen persistente del servidor y se incluyen en las copias de seguridad diarias. Subir prendas no requiere hacer un commit ni reconstruir la web.

También puedes adjuntar fotos en el chat para recibir ayuda con los nombres, las descripciones y las categorías. Adjuntar una foto en el chat por sí solo no la publica: hay que guardarla en la tienda desde el formulario o mediante su API de administración.

## Aplicar esta actualización en el servidor

En la sesión SSH del servidor:

```bash
cd /opt/luna-rose
bash scripts/deploy.sh codex/whatsapp-catalog
```

El script trae los cambios de GitHub, crea una copia de seguridad y reconstruye los servicios. Al arrancar, la actualización traduce los textos originales de ejemplo y elimina la ubicación de ejemplo. Conserva los textos que el propietario haya personalizado y mantiene los identificadores, las fotos y los registros existentes.

El despliegue automático desde GitHub todavía requiere configurar sus secretos y publicar estos cambios en `main`. Hasta entonces, las actualizaciones del código se aplican con el comando anterior.
