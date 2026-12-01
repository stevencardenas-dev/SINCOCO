# Manual del sistema de SINCOCO

Dirigido a quien instala, configura, despliega o mantiene SINCOCO. El detalle
de la infraestructura (identificadores de recursos de AWS, políticas IAM y
runbooks) está en [`deploy/README.md`](../../deploy/README.md); este manual
resume lo necesario y enlaza el resto.

## 1. Arquitectura

| Capa | Tecnología | Dónde corre |
|---|---|---|
| Frontend | React 18 · Vite 5 · TailwindCSS 3 | Build estático en S3, servido por CloudFront |
| Backend | Node.js 18+ · Express 4 (ESM, capas Controller – Service – Repository), JWT, bcrypt | EC2 detrás de nginx (puerto 3005 interno), servicio `systemd` `sincoco-backend` |
| Base de datos | MySQL 8 (`docs/schema.sql`: 39 tablas y 4 triggers) | RDS en producción; MySQL 8 en Docker en local |

Una sola distribución de CloudFront sirve el frontend desde S3 y enruta `/api/*`
hacia la EC2; todo queda en el mismo origen, por lo que no hay CORS que
configurar. nginx solo atiende peticiones que traen el header de verificación de
origen que añade CloudFront. Región: `us-east-2`.

## 2. Instalación local

Requisitos: Node.js 18+, Docker, cliente `mysql`.

```bash
# Base de datos (MySQL 8; MariaDB no sirve: la colación utf8mb4_0900_ai_ci es exclusiva de MySQL 8)
docker start mysql
mysql -h 127.0.0.1 -uroot -p < docs/schema.sql
mysql -h 127.0.0.1 -uroot -p sincoco < docs/seed_usuarios_prueba.sql
# seeds opcionales: docs/seed_permisos_prueba.sql, seed_catalogos_prueba.sql,
# seed_proyectos_prueba.sql, seed_materiales_prueba.sql, seed_operaciones_prueba.sql

# Backend
cd backend && npm install
cp .env.example .env     # ajustar credenciales y JWT_SECRET
node scripts/seed.js     # obligatorio: genera los hashes bcrypt reales
npm run dev              # http://localhost:3005

# Frontend
cd frontend && npm install
npm run dev              # http://localhost:5173 (proxy a /api)
```

Orden de seeds: `seed_usuarios_prueba.sql` va **antes** que
`seed_permisos_prueba.sql`, porque la matriz `roles_permisos` se construye
sobre los roles ya existentes; al revés, todos los usuarios quedan sin permisos.

## 3. Configuración

Variables del backend (`backend/.env`, plantilla en `backend/.env.example`):

| Variable | Uso |
|---|---|
| `PORT` | Puerto del API (3005); debe coincidir con el proxy de `frontend/vite.config.js` |
| `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexión a MySQL |
| `JWT_SECRET` | Firma de los tokens; usar una cadena larga y aleatoria (RNF04) |
| `SMTP_USER`, `SMTP_PASS` | Correo de recuperación de contraseña (Gmail con contraseña de aplicación). Sin ellas no se envían correos y el administrador entrega el código desde *Usuarios* |

En producción el `.env` completo vive cifrado en SSM Parameter Store
(`/sincoco/backend-env`) y el secreto del header de origen en
`/sincoco/origin-verify`. Nada de esto se guarda en el repositorio ni en los
secretos de GitHub.

## 4. Despliegue

El despliegue es **manual y solo desde `main`**, con el workflow
`.github/workflows/desplegar.yml` (*Actions* → **Desplegar SINCOCO en AWS** →
*Run workflow*):

| Entrada | Valores |
|---|---|
| `componente` | `todo`, `backend` o `frontend` |
| `motivo` | texto libre; queda en el resumen de la ejecución |
| `saltar_pruebas` | `no` (por defecto); `si` solo en emergencias |

Jobs, en orden: `pruebas` (MySQL 8 de CI, esquema, seeds, migraciones, pruebas
unitarias y de API) → `migrar` (aplica `docs/migraciones/pendientes/` al RDS) →
`backend` (empaqueta, sube a S3 e instala en la EC2 por SSM) y `frontend`
(build, S3 e invalidación de CloudFront) → `resumen`. El backend no se instala
si la migración falla. GitHub se autentica en AWS con OIDC, sin claves
guardadas; el rol solo se puede asumir desde la rama `main`.

Plan de despliegue de cada sprint: ver `deploy/README.md`, sección «Puesta en
producción» (orden, verificación y qué hacer si algo sale mal).

Verificación posterior:

```bash
# servicio y nginx
systemctl is-active sincoco-backend nginx        # vía SSM Run Command
tail -n 50 /opt/sincoco/logs/backend.log
```

y en el navegador: la aplicación carga con los recursos nuevos, el inicio de
sesión funciona y las operaciones del sprint responden.

### Migraciones de esquema

El pipeline **no** carga `docs/schema.sql` en producción (empieza con
`DROP TABLE`). Los cambios de esquema se agregan como
`docs/migraciones/pendientes/migracion_<tema>.sql`, idempotentes, y al aplicarse
en el RDS se mueven a `aplicadas/`. Estado vigente: [`docs/MIGRACIONES.md`](../MIGRACIONES.md).

## 5. Estructura del repositorio

```
SINCOCO/
├── backend/            # API (routes, controllers, services, repositories, dtos, entities, middleware)
│   └── test/           # pruebas unitarias por historia (node:test)
├── frontend/           # React + Vite (pages, components, services, lib)
├── tests/              # pruebas de API y de navegador (Python)
├── deploy/             # scripts e infraestructura de AWS (nginx, systemd, IAM)
├── docs/               # esquema, seeds, migraciones, línea base, sprints, trazabilidad, manuales
├── specs/              # handoff y decisiones de sesión
└── .github/workflows/  # pruebas-pr.yml, migrar-base.yml, desplegar.yml
```

Flujo de trabajo: ramas `HU-NN_Descripcion`, pull request hacia `main` con las
pruebas del backend en verde, y despliegue manual. Regla de protección de `main`
propuesta en [`docs/RAMA_PROTEGIDA.md`](../RAMA_PROTEGIDA.md).

## 6. Pruebas

```bash
cd backend && npm test             # unitarias (node:test, dobles en memoria)
python3 tests/<prueba>.py          # API y navegador, con backend, frontend y base arriba
```

Las pruebas de interfaz (`test_ui_*.py`) necesitan Playwright y un navegador y
se ejecutan en local antes de empujar; el pipeline corre las unitarias y las de
API.

## 7. Operación y monitoreo

| Tarea | Cómo |
|---|---|
| Ver logs del backend | SSM Run Command: `tail -n 50 /opt/sincoco/logs/backend.log` |
| Estado de servicios | `systemctl is-active sincoco-backend nginx` |
| Reiniciar tras cambiar el `.env` en SSM | `systemctl restart sincoco-backend` (corte de unos segundos) |
| Consultar quién hizo qué | Pantalla *Auditoría* (bitácora de operaciones críticas) |

La instancia se administra con SSM, sin claves SSH ni puerto 22 abierto a
Internet.

## 8. Respaldo y recuperación

**Qué hay que proteger**

| Elemento | Dónde está | Cómo se recupera |
|---|---|---|
| Código y documentación | GitHub (`main` y ramas) | `git clone` del repositorio |
| Esquema de la base | `docs/schema.sql` + `docs/migraciones/` | `deploy/cargar-base.sh` en una base vacía (incluye el historial de migraciones) |
| Datos de la base | RDS `sincoco-db` | Volcado `mysqldump` (ver abajo); el RDS se creó con retención de respaldos automáticos en 0, así que las copias son manuales |
| Secretos | SSM Parameter Store (`SecureString`) | Se regeneran con el procedimiento de `deploy/README.md` («Secretos») |
| Build del frontend y paquete del backend | Buckets S3 de despliegue | Se regeneran ejecutando de nuevo el workflow de despliegue |

**Respaldo de datos (manual)**

```bash
# Desde la EC2 (el RDS no es público), con las credenciales del .env de la aplicación
MYSQL_PWD="$DB_PASSWORD" mysqldump -h "$DB_HOST" -u "$DB_USER" \
  --single-transaction --skip-lock-tables --set-gtid-purged=OFF --no-tablespaces \
  --routines --triggers --events sincoco > /tmp/sincoco-respaldo.sql
```

Procedimiento completo, con el paso de abrir y cerrar el acceso: [`docs/REPLICAR_ESQUEMA_AWS.md`](../REPLICAR_ESQUEMA_AWS.md).
Un volcado con datos contiene usuarios y hashes: **no se sube al repositorio**.

**Recuperación**

1. *Código o interfaz dañados:* `git revert <commit>` y relanzar el despliegue
   sobre `main`; el workflow publica lo que hay en la rama. Las migraciones del
   proyecto son aditivas, así que no hace falta revertir el esquema.
2. *Servicio caído:* revisar `systemctl status sincoco-backend` y el log; reiniciar.
3. *Base dañada o vacía:* cargar el respaldo con `mysql` sobre una base MySQL 8
   (`mysql -h <host> -u <usuario> -p sincoco < respaldo.sql`) o, si no hay
   datos que conservar, `deploy/cargar-base.sh`. `FORZAR_ESQUEMA=1` borra los
   datos existentes.
4. *Instancia recreada:* actualizar el origen de CloudFront con el nuevo DNS
   (con la IP elástica asociada no cambia).

## 9. Limitaciones conocidas

- Desplegar el backend reinicia el servicio y produce unos segundos de corte.
- La sesión es única por cuenta; todas las sesiones abiertas se cierran una vez
  al desplegar una versión que cambia la autenticación.
- El pipeline no ejecuta las pruebas de interfaz; un cambio solo de pantalla
  puede pasar el pipeline y requerir verificación manual.
