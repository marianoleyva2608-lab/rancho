# Servidor del almacén de medicinas (página + API). Escucha en el puerto 80.
FROM node:22-alpine
WORKDIR /app
COPY server/package.json server/package-lock.json server/
RUN cd server && npm ci --omit=dev
COPY server/server.js server/
COPY almacen/ almacen/
ENV PORT=80
EXPOSE 80
CMD ["node", "server/server.js"]
