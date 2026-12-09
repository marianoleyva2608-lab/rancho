# rancho

Código de Agropecuaria El Tepetatillo S.A. de C.V.

## almacen/

Almacén de medicinas (inventario por almacén TEP, JUD, JMA, PAL y LUZ, entradas, salidas, traspasos y etiquetas QR).

- `index.html`: la página.
- `seed.json`: inventario inicial tomado del reporte de CONTPAQi «Cantidades en Almacén».
- `qrcode.js`: generador de códigos QR.
- `logo.png`: logo de la empresa.

La versión en línea es https://claude.ai/artifact/2T85cikg1jTPRDG79yWYn1. La página guarda los datos con la base de datos de las páginas de Claude (`db`), así que abierta fuera de Claude se ve pero no guarda movimientos.

## Despliegue

El `Dockerfile` de la raíz sirve `almacen/` con nginx en el puerto 80. En EasyPanel: fuente GitHub, rama `main`, ruta `/`, compilación con Dockerfile y puerto 80 en Dominios.
