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

Cada publicación tiene una foto. Puedes repetir estos pasos para publicar más prendas. No hay selectores de talla, carrito ni pagos en línea.

## Perfil, portada y contacto

El formulario **Perfil de la tienda** cambia el nombre, la descripción y la portada del sitio. **Subir foto de portada** permite elegir una imagen de tu computadora; no necesitas escribir un enlace de imagen. Después de subirla, pulsa **Guardar perfil**.

Si no se puede cargar el perfil guardado, el formulario queda bloqueado para proteger tus datos. Pulsa **Reintentar cargar perfil**. La portada debe terminar de leerse antes de guardar.

**Facebook (opcional)** muestra un enlace debajo del nombre de la boutique cuando guardas una dirección válida. **WhatsApp (opcional)** muestra el enlace de contacto que pegues desde WhatsApp. Ambos campos comienzan vacíos. Déjalos vacíos y guarda para ocultarlos. No necesitas cambiar GitHub ni reconstruir la web para actualizar estos enlaces.

El nombre de contacto y el correo se conservan en el área privada. No aparecen en el catálogo público. Las fotos de prendas se publican desde el formulario separado **Publicar una prenda**.

Las fotos y las descripciones se guardan en el volumen persistente del servidor y se incluyen en las copias de seguridad diarias. Subir prendas no requiere hacer un commit ni reconstruir la web.

## Editar, retirar y volver a publicar

En **Mis prendas**, pulsa **Editar** para cambiar el nombre, la categoría o la descripción. La foto existente se conserva si no eliges otra. Pulsa **Guardar cambios** para aplicar la edición.

**Retirar** oculta una prenda del catálogo público y conserva sus datos y su foto. La verás marcada como **Retirada** en el área privada. Usa **Volver a publicar** para mostrarla otra vez. La retirada es reversible y no borra las fotos ni el historial.

También puedes adjuntar fotos en el chat para recibir ayuda con los nombres, las descripciones y las categorías. Adjuntar una foto en el chat por sí solo no la publica: hay que guardarla en la tienda desde el formulario o mediante su API de administración.

## Actualizaciones del código

El despliegue automático está activo: los cambios enviados a `main` pasan las pruebas y se publican en el servidor. La computadora del propietario puede estar apagada. Las fotos, prendas y cambios del perfil se guardan directamente desde el panel; no necesitan cambiar GitHub.

Solo si necesitas aplicar una actualización manual, en la sesión SSH del servidor:

```bash
cd /opt/luna-rose
bash scripts/deploy.sh main
```

El script trae los cambios de GitHub, crea una copia de seguridad y reconstruye los servicios. Al arrancar, la actualización traduce los textos originales de ejemplo y elimina la ubicación de ejemplo. Conserva los textos que el propietario haya personalizado y mantiene los identificadores, las fotos y los registros existentes.
