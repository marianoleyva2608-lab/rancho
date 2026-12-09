# rancho

Código de Agropecuaria El Tepetatillo S.A. de C.V.

## almacen/

Almacén de medicinas (inventario por almacén TEP, JUD, JMA, PAL y LUZ, entradas, salidas, traspasos y etiquetas QR).

- `index.html`: la página.
- `seed.json`: inventario inicial tomado del reporte de CONTPAQi «Cantidades en Almacén».
- `qrcode.js`: generador de códigos QR.
- `jsQR.js`: lector de QR para el botón «Escanear QR» (jsQR 1.4.0, licencia Apache 2.0) cuando el navegador no trae lector propio.
- `logo.png`: logo de la empresa.

- `api.js`: fuera de Claude, conecta la página con el servidor propio.

La versión en línea de Claude es https://claude.ai/artifact/2T85cikg1jTPRDG79yWYn1.

## server/

Servidor en Node que sirve la página y una API (`/api/inv`, `/api/movs`, `/api/reqs` para requisiciones). La primera vez carga los 531 productos de `seed.json`.

Variables de entorno:
- `DATABASE_URL`: conexión a Postgres. Sin ella guarda en el archivo `/data/almacen.json`.
- `APP_PASSWORD`: si se pone, el navegador pide contraseña (el usuario puede ser cualquiera).
- `PORT`: puerto, 80 por omisión.

## Despliegue en EasyPanel

1. Crear un servicio Postgres y copiar su «Internal Connection URL».
2. En la app `rancho`: fuente GitHub, rama `main`, ruta `/`, compilación con Dockerfile.
3. En Entorno: `DATABASE_URL=<esa URL>` y `APP_PASSWORD=<contraseña>`.
4. Implementar. En Dominios, puerto 80.
