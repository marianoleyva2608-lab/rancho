# Sirve la página del almacén de medicinas como sitio estático.
FROM nginx:alpine
COPY almacen/ /usr/share/nginx/html/
EXPOSE 80
