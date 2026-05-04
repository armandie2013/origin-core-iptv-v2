# Origin Core IPTV V2

Origin Core IPTV V2 es una aplicación Node.js/TypeScript pensada para funcionar como **servidor Origin** dentro de una arquitectura IPTV con nodos Edge.

Su función principal es recibir solicitudes desde el backend, usuarios o edges, tomar señales desde una fuente IPTV como **Tvheadend**, y entregar streams mediante proxy HTTP, manteniendo control sobre conexiones, canales activos y estado general del servicio.

---

## 1. Descripción general

Este proyecto cumple el rol de **Origin Central** dentro del sistema IPTV.

Permite:

- Exponer streams IPTV desde una fuente interna como Tvheadend.
- Servir canales mediante proxy `.ts`.
- Centralizar la salida de canales hacia nodos Edge.
- Evitar que múltiples usuarios o edges consuman directamente desde la fuente original.
- Mostrar un panel básico de estado.
- Exponer endpoint `/health` para monitoreo.
- Controlar relays activos.
- Aplicar política de cierre automático de relays sin clientes.
- Mantener una arquitectura preparada para múltiples edges y localidades.

---

## 2. Arquitectura esperada

```txt
Fuente IPTV / Tvheadend
        |
        |  http://SOURCE_BASE_URL/stream/channelid/ID?profile=pass
        |
Origin Core IPTV V2
        |
        |  /proxy/:channelId.ts
        |
Edges / Backend / Clientes autorizados
```

Ejemplo:

```txt
Tvheadend: http://172.16.0.11:9981
Origin:    http://10.254.1.11:4001
Panel:     http://10.254.1.11:4010/panel
Health:    http://10.254.1.11:4010/health
```

---

## 3. Tecnologías utilizadas

- Node.js
- TypeScript
- Express
- Axios
- CORS
- Dotenv
- Nginx
- Ubuntu Server 24.04 LTS
- systemd
- Tvheadend como fuente IPTV

---

## 4. Requisitos previos

Servidor recomendado:

- Ubuntu Server 24.04 LTS
- CPU Intel i5/i7 o superior para producción
- RAM mínima: 4 GB
- Red estable, preferentemente cableada
- Acceso SSH
- IP fija
- Conectividad hacia la fuente IPTV
- Conectividad hacia los nodos Edge

Paquetes necesarios:

```bash
sudo apt update
sudo apt install -y git curl nano nginx htop
```

Instalar Node.js LTS:

```bash
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt install -y nodejs
```

Verificar instalación:

```bash
node -v
npm -v
```

---

## 5. Clonar el proyecto

Ubicación recomendada:

```bash
sudo mkdir -p /opt/origin-core-iptv-v2
sudo chown -R $USER:$USER /opt/origin-core-iptv-v2
cd /opt/origin-core-iptv-v2
```

Clonar repositorio:

```bash
git clone https://github.com/armandie2013/origin-core-iptv-v2.git app
cd app
```

---

## 6. Instalar dependencias

```bash
npm install
```

---

## 7. Variables de entorno

Crear archivo `.env` en la raíz del proyecto:

```bash
nano .env
```

Ejemplo de configuración:

```env
PORT=4010

NODE_NAME=Origin Central V2
NODE_CODE=ORIGIN-CENTRAL-V2

PUBLIC_BASE_URL=http://10.254.1.11:4001
SOURCE_BASE_URL=http://172.16.0.11:9981
SOURCE_PROFILE=pass

RELAY_IDLE_CLOSE_MS=0
```

---

## 8. Descripción de variables `.env`

### `PORT`

Puerto donde escucha la aplicación Node.js.

Ejemplo:

```env
PORT=4010
```

---

### `NODE_NAME`

Nombre descriptivo del nodo Origin.

Ejemplo:

```env
NODE_NAME=Origin Central V2
```

---

### `NODE_CODE`

Código único del nodo.

Ejemplo:

```env
NODE_CODE=ORIGIN-CENTRAL-V2
```

---

### `PUBLIC_BASE_URL`

URL pública o interna por la cual los edges o clientes acceden a los streams del Origin.

Ejemplo:

```env
PUBLIC_BASE_URL=http://10.254.1.11:4001
```

Normalmente este puerto corresponde al proxy Nginx.

---

### `SOURCE_BASE_URL`

URL base de la fuente IPTV.

Ejemplo con Tvheadend:

```env
SOURCE_BASE_URL=http://172.16.0.11:9981
```

---

### `SOURCE_PROFILE`

Perfil utilizado en Tvheadend.

Ejemplo:

```env
SOURCE_PROFILE=pass
```

---

### `RELAY_IDLE_CLOSE_MS`

Tiempo en milisegundos para cerrar un canal que no tiene clientes conectados.

Ejemplo:

```env
RELAY_IDLE_CLOSE_MS=0
```

Significa que los canales no se cierran automáticamente aunque queden sin clientes.

Ejemplo:

```env
RELAY_IDLE_CLOSE_MS=10800000
```

Significa que los canales sin clientes se cierran luego de 3 horas.

---

## 9. Ejecutar en modo desarrollo

```bash
npm run dev
```

La aplicación debería iniciar en el puerto configurado.

Probar:

```bash
curl http://localhost:4010/health
```

---

## 10. Compilar para producción

```bash
npm run build
```

Esto genera la carpeta:

```txt
dist/
```

---

## 11. Ejecutar en producción manualmente

```bash
npm run start
```

---

## 12. Endpoints principales

### Health check

```http
GET /health
```

Ejemplo:

```bash
curl http://10.254.1.11:4010/health
```

Respuesta esperada:

```json
{
  "ok": true,
  "service": "origin-core-iptv-v2",
  "nodeName": "Origin Central V2",
  "nodeCode": "ORIGIN-CENTRAL-V2"
}
```

---

### Panel web

```http
GET /panel
```

Ejemplo:

```txt
http://10.254.1.11:4010/panel
```

Muestra información básica del nodo, estado del sistema y relays activos.

---

### Proxy TS

```http
GET /proxy/:channelId.ts
```

Ejemplo:

```txt
http://10.254.1.11:4001/proxy/123.ts
```

El Origin toma el canal desde Tvheadend usando:

```txt
http://SOURCE_BASE_URL/stream/channelid/123?profile=SOURCE_PROFILE
```

---

## 13. Configurar Nginx

Crear archivo de configuración:

```bash
sudo nano /etc/nginx/sites-available/origin-core-iptv-v2
```

Contenido recomendado:

```nginx
server {
    listen 4001;
    server_name _;

    location / {
        proxy_pass http://127.0.0.1:4010;
        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;

        proxy_buffering off;
        proxy_request_buffering off;

        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }
}
```

Habilitar sitio:

```bash
sudo ln -s /etc/nginx/sites-available/origin-core-iptv-v2 /etc/nginx/sites-enabled/origin-core-iptv-v2
```

Verificar configuración:

```bash
sudo nginx -t
```

Reiniciar Nginx:

```bash
sudo systemctl restart nginx
```

Verificar estado:

```bash
sudo systemctl status nginx
```

---

## 14. Crear servicio systemd

Crear archivo:

```bash
sudo nano /etc/systemd/system/origin-core-iptv-v2.service
```

Contenido:

```ini
[Unit]
Description=Origin Core IPTV V2 App
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/origin-core-iptv-v2/app
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=5
Environment=NODE_ENV=production

StandardOutput=append:/var/log/iptv/origin-app.log
StandardError=append:/var/log/iptv/origin-app-error.log

[Install]
WantedBy=multi-user.target
```

Crear carpeta de logs:

```bash
sudo mkdir -p /var/log/iptv
sudo chown -R $USER:$USER /var/log/iptv
```

Recargar systemd:

```bash
sudo systemctl daemon-reload
```

Habilitar servicio:

```bash
sudo systemctl enable origin-core-iptv-v2
```

Iniciar servicio:

```bash
sudo systemctl start origin-core-iptv-v2
```

Ver estado:

```bash
sudo systemctl status origin-core-iptv-v2
```

---

## 15. Verificar servicio en producción

Probar health local:

```bash
curl http://127.0.0.1:4010/health
```

Probar health vía Nginx:

```bash
curl http://10.254.1.11:4001/health
```

Probar panel:

```txt
http://10.254.1.11:4010/panel
```

O vía Nginx:

```txt
http://10.254.1.11:4001/panel
```

Probar stream:

```txt
http://10.254.1.11:4001/proxy/ID_DEL_CANAL.ts
```

---

## 16. Comandos útiles

Ver estado del servicio:

```bash
sudo systemctl status origin-core-iptv-v2
```

Reiniciar servicio:

```bash
sudo systemctl restart origin-core-iptv-v2
```

Detener servicio:

```bash
sudo systemctl stop origin-core-iptv-v2
```

Ver logs en vivo:

```bash
sudo journalctl -u origin-core-iptv-v2 -f
```

Ver log principal:

```bash
tail -f /var/log/iptv/origin-app.log
```

Ver log de errores:

```bash
tail -f /var/log/iptv/origin-app-error.log
```

Ver procesos Node:

```bash
ps aux | grep node
```

Ver puertos abiertos:

```bash
sudo ss -ltnp
```

Ver recursos del servidor:

```bash
htop
```

---

## 17. Proceso de actualización en producción

Entrar al proyecto:

```bash
cd /opt/origin-core-iptv-v2/app
```

Verificar rama y estado:

```bash
git status
git branch
```

Traer últimos cambios:

```bash
git pull
```

Instalar dependencias nuevas si las hubiera:

```bash
npm install
```

Eliminar build anterior:

```bash
rm -rf dist
```

Compilar nuevamente:

```bash
npm run build
```

Reiniciar servicio:

```bash
sudo systemctl restart origin-core-iptv-v2
```

Verificar estado:

```bash
sudo systemctl status origin-core-iptv-v2
```

Ver logs:

```bash
sudo journalctl -u origin-core-iptv-v2 -f
```

Probar health:

```bash
curl http://127.0.0.1:4010/health
```

---

## 18. Verificar qué `.env` usa el servicio

Ver configuración real del servicio:

```bash
sudo systemctl cat origin-core-iptv-v2
```

Ver carpeta de trabajo:

```bash
sudo systemctl status origin-core-iptv-v2
```

Buscar archivos `.env`:

```bash
sudo find /opt/origin-core-iptv-v2 -name ".env" -type f
```

Editar el `.env` correcto:

```bash
nano /opt/origin-core-iptv-v2/app/.env
```

Después de modificar `.env`, reiniciar:

```bash
sudo systemctl restart origin-core-iptv-v2
```

---

## 19. Flujo recomendado para instalar desde cero

```bash
sudo apt update
sudo apt install -y git curl nano nginx htop

curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt install -y nodejs

sudo mkdir -p /opt/origin-core-iptv-v2
sudo chown -R $USER:$USER /opt/origin-core-iptv-v2

cd /opt/origin-core-iptv-v2
git clone https://github.com/armandie2013/origin-core-iptv-v2.git app

cd app
npm install
nano .env

npm run build
npm run start
```

Luego configurar Nginx y systemd según las secciones anteriores.

---

## 20. Notas importantes

- No subir el archivo `.env` al repositorio.
- No subir la carpeta `node_modules`.
- No subir la carpeta `dist` salvo que se decida versionar builds.
- Siempre ejecutar `npm install` después de un `git pull` si cambiaron dependencias.
- Siempre reconstruir con `npm run build` antes de reiniciar producción.
- Usar `systemctl cat` para confirmar el `WorkingDirectory` real del servicio.
- Usar `find` para confirmar qué `.env` está leyendo la app.
- Para producción, se recomienda acceder a los streams a través de Nginx.
- El puerto interno de Node puede ser distinto al puerto público de Nginx.
- Para pruebas, se puede usar `/health`, `/panel` y `/proxy/:id.ts`.

---

## 21. Seguridad recomendada

Se recomienda:

- Limitar acceso SSH por firewall.
- Usar IP fija.
- Permitir acceso al Origin solo desde edges autorizados.
- No exponer la fuente Tvheadend directamente a clientes.
- No publicar credenciales en GitHub.
- Usar túneles, VPN o VLANs privadas entre Origin y Edges.
- Mantener actualizado Ubuntu Server.
- Revisar logs periódicamente.

---

## 22. Ejemplo de URLs finales

```txt
Health Node:
http://10.254.1.11:4010/health

Panel Node:
http://10.254.1.11:4010/panel

Health vía Nginx:
http://10.254.1.11:4001/health

Panel vía Nginx:
http://10.254.1.11:4001/panel

Stream:
http://10.254.1.11:4001/proxy/123.ts
```

---

## 23. Estructura recomendada del proyecto

La estructura general esperada del proyecto es similar a:

```txt
origin-core-iptv-v2/
├── src/
│   ├── controllers/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   └── index.ts
├── dist/
├── package.json
├── tsconfig.json
├── .env
└── README.md
```

La carpeta `dist/` se genera al ejecutar:

```bash
npm run build
```

---

## 24. Dependencias principales del proyecto

Las dependencias se instalan automáticamente con:

```bash
npm install
```

Las más importantes son:

- `express`: servidor HTTP.
- `axios`: solicitudes HTTP hacia fuentes externas.
- `cors`: configuración de acceso entre servicios.
- `dotenv`: carga de variables de entorno desde `.env`.
- `typescript`: compilación del proyecto.
- `ts-node-dev`: ejecución en desarrollo.
- `@types/*`: tipos necesarios para TypeScript.

---

## 25. Uso con Tvheadend

Este Origin está preparado para consumir canales desde Tvheadend usando URLs del tipo:

```txt
http://SOURCE_BASE_URL/stream/channelid/ID?profile=SOURCE_PROFILE
```

Ejemplo real:

```txt
http://172.16.0.11:9981/stream/channelid/123?profile=pass
```

El Origin luego expone el canal como:

```txt
http://10.254.1.11:4001/proxy/123.ts
```

De esta forma, los clientes o edges no consumen directamente desde Tvheadend, sino desde el Origin.

---

## 26. Uso con nodos Edge

Los nodos Edge pueden consumir el stream del Origin usando la URL pública configurada en:

```env
PUBLIC_BASE_URL=http://10.254.1.11:4001
```

Ejemplo de consumo desde Edge:

```txt
http://10.254.1.11:4001/proxy/123.ts
```

El objetivo es que múltiples clientes conectados a un Edge no abran múltiples conexiones contra Tvheadend, sino que el flujo quede centralizado y controlado.

---

## 27. Consideraciones de producción

Para producción se recomienda:

- Ejecutar la app con `systemd`.
- Usar Nginx como proxy frontal.
- Mantener el Origin en una red privada.
- Permitir acceso únicamente a backend y edges autorizados.
- Configurar logs persistentes.
- Monitorear `/health`.
- Monitorear consumo de CPU, RAM y red.
- Usar `RELAY_IDLE_CLOSE_MS=0` si se desea mantener canales abiertos.
- Usar `RELAY_IDLE_CLOSE_MS=10800000` para cerrar canales sin clientes luego de 3 horas.

---

## 28. Troubleshooting

### El servicio no inicia

Ver estado:

```bash
sudo systemctl status origin-core-iptv-v2
```

Ver logs:

```bash
sudo journalctl -u origin-core-iptv-v2 -f
```

Verificar si existe `dist/`:

```bash
ls -la dist
```

Si no existe, compilar:

```bash
npm run build
```

---

### El `.env` no toma los cambios

Confirmar carpeta real del servicio:

```bash
sudo systemctl cat origin-core-iptv-v2
```

Buscar archivos `.env`:

```bash
sudo find /opt/origin-core-iptv-v2 -name ".env" -type f
```

Editar el correcto y reiniciar:

```bash
nano /opt/origin-core-iptv-v2/app/.env
sudo systemctl restart origin-core-iptv-v2
```

---

### Nginx no responde

Verificar configuración:

```bash
sudo nginx -t
```

Reiniciar:

```bash
sudo systemctl restart nginx
```

Ver estado:

```bash
sudo systemctl status nginx
```

Ver puertos:

```bash
sudo ss -ltnp
```

---

### El stream queda cargando

Verificar que la fuente Tvheadend responda:

```bash
curl -I http://172.16.0.11:9981
```

Verificar que el Origin responda:

```bash
curl http://127.0.0.1:4010/health
```

Verificar que Nginx responda:

```bash
curl http://10.254.1.11:4001/health
```

Ver logs del Origin:

```bash
sudo journalctl -u origin-core-iptv-v2 -f
```

---

## 29. Licencia y uso

Este proyecto forma parte de una solución IPTV privada.

El uso, copia, distribución o modificación queda sujeto a la autorización del propietario del repositorio.

---