# SINCOCO — Sistema de Información para el Control Integral de Proyectos de Construcción, Inventarios y Personal

Sistema de información web para la **gestión, control y trazabilidad** de los
proyectos de construcción, inventarios, personal y servicios externos de la
**Constructora XYZ** (microempresa de Cúcuta, Norte de Santander).

> Proyecto académico · Análisis y Diseño de Sistemas · Universidad Francisco de
> Paula Santander (UFPS), Ingeniería de Sistemas · Grupo 7 · 2026.

## Ficha del software

| Campo | Valor |
|---|---|
| Nombre | SINCOCO |
| Cliente (caso de estudio) | Constructora XYZ, Cúcuta |
| Asignatura / institución | Análisis y Diseño de Sistemas · UFPS |
| Docente y Scrum Master | Nelson Beltrán Galvis |
| Product Owner | Kevin Steven Marín Cárdenas |
| Desarrolladores | Ángel Johany Vesga Sarmiento · Jimmy Alejandro Bonilla Castro · Juan David Llanos Castañeda · Gian Karlo Abril Fierro · Álvaro Sneider Portillo Mora |
| Alcance entregado | 41 historias de usuario (HU-01 a HU-41), 41 casos de uso, 12 épicas, 166 puntos de historia en 4 sprints |
| Metodología | Híbrida: línea base predictiva (requerimientos, casos de uso, modelo de datos) y ejecución con Scrum |
| Aplicación desplegada | <https://d2u6xogluht7jo.cloudfront.net/login> |
| Gestión (Jira, proyecto AYD) | <https://grupo7-constructora.atlassian.net/jira/software/projects/AYD/boards/36/backlog> |
| Repositorio | <https://github.com/stevencardenas-dev/SINCOCO> |

Las credenciales de las cuentas de demostración las entrega el equipo por
separado; no se publican en el repositorio.

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | React 18 · Vite 5 · TailwindCSS 3 · React Router 6 · Recharts · Leaflet |
| Backend | Node.js · Express 4 · JWT · bcrypt · mysql2 · pdfkit · nodemailer (ESM, en capas Controller – Service – Repository) |
| Base de datos | MySQL 8 (`docs/schema.sql`: 39 tablas y 4 triggers) |
| Despliegue | AWS: CloudFront + S3 (frontend), EC2 + nginx (API), RDS MySQL; flujo de GitHub Actions (ver `deploy/README.md`) |

> El esquema usa la colación `utf8mb4_0900_ai_ci`, exclusiva de MySQL 8:
> cargar `docs/schema.sql` requiere MySQL 8, sin modificaciones.

## Módulos

Roles del sistema: administrador, gerente, maestro de obra y encargado de bodega
(permisos en `docs/MATRIZ_PERMISOS.md`).

| Módulo | Épica | Historias |
|---|---|---|
| Usuarios, roles y acceso | EP-01 | HU-01 |
| Proyectos, plan de trabajo y cierre | EP-02 | HU-02, HU-03, HU-34, HU-38 |
| Personal y asignaciones | EP-03 | HU-04, HU-05, HU-06, HU-31, HU-33 |
| Inventario de materiales | EP-04 | HU-07, HU-08, HU-09, HU-19, HU-20, HU-26, HU-29, HU-36, HU-40 |
| Inventario de herramientas | EP-05 | HU-10, HU-11, HU-12, HU-27, HU-30, HU-35, HU-37 |
| Proveedores y servicios externos | EP-06 | HU-13, HU-28, HU-32, HU-41 |
| Incidencias de obra | EP-07 | HU-14 |
| Costos e indicadores | EP-08 | HU-15, HU-16, HU-39 |
| Auditoría y trazabilidad | EP-09 | HU-17, HU-18 |
| Avance y evidencias | EP-10 | HU-21, HU-22 |
| Alertas del sistema | EP-11 | HU-23, HU-24 |
| Reportes | EP-12 | HU-25 |

El detalle de cada historia (Jira, caso de uso, RF, criterios, pruebas, ramas y
commits) está en [`docs/trazabilidad.md`](docs/trazabilidad.md).

## Puesta en marcha

Requiere Node.js 18+, Docker y el cliente `mysql`.

```bash
# 1. Base de datos (MySQL 8 en Docker, publicado en 127.0.0.1:3306)
docker start mysql                                # si no está arriba
mysql -h 127.0.0.1 -uroot -p < docs/schema.sql
mysql -h 127.0.0.1 -uroot -p sincoco < docs/seed_usuarios_prueba.sql

# 2. Backend (puerto 3005)
cd backend
npm install
cp .env.example .env        # ajustar credenciales y JWT_SECRET
node scripts/seed.js        # OBLIGATORIO: genera los hashes bcrypt reales
npm run dev                 # http://localhost:3005

# 3. Frontend (en otra terminal, puerto 5173)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

`node scripts/seed.js` es obligatorio: el SQL siembra un hash de marcador y sin
este paso ningún usuario puede iniciar sesión. Los usuarios de prueba (uno por
rol) están en `docs/seed_usuarios_prueba.sql`. Hay más datos de prueba en
`docs/seed_*.sql`.

Variables de entorno (`backend/.env.example`): `PORT`, `DB_HOST`, `DB_USER`,
`DB_PASSWORD`, `DB_NAME`, `JWT_SECRET` y, para el correo de recuperación de
contraseña, `SMTP_USER` y `SMTP_PASS`. No se suben credenciales reales al
repositorio.

Las migraciones de esquema y su estado en AWS están en
[`docs/MIGRACIONES.md`](docs/MIGRACIONES.md).

## Pruebas

```bash
cd backend && npm test      # 46 suites unitarias (node:test, dobles en memoria)
```

Las pruebas de API y de navegador (`tests/`, Python) requieren el backend, el
frontend y la base corriendo:

```bash
python3 tests/test_login_rbac.py        # login real y menú por rol
python3 tests/test_hu34_reprogramacion.py
```

El flujo de GitHub Actions (`.github/workflows/`) ejecuta las pruebas en cada
pull request y antes de cada despliegue; solo se despliega con las pruebas en
verde. La relación historia → prueba está en `docs/trazabilidad.md` (tabla B).

## Estructura

```
SINCOCO/
├── backend/     # API Express (ESM, en capas): routes, controllers, services, repositories, dtos, entities
│   └── test/    # pruebas unitarias por historia (node:test)
├── frontend/    # React + Vite: interfaz por rol
├── tests/       # pruebas de API y de navegador (Python)
├── deploy/      # infraestructura y scripts de despliegue en AWS
├── docs/        # esquema, seeds, línea base, sprints, trazabilidad y modelos
├── specs/       # handoff y decisiones de sesión
└── .github/workflows/   # pruebas en PR, migración de base y despliegue
```

## Documentación

| Ubicación | Contenido |
|---|---|
| [`docs/linea-base/`](docs/linea-base/README.md) | requerimientos (RF, RNF), reglas de negocio y trazabilidad de la Primera Entrega, con los cambios posteriores |
| [`docs/sprints/`](docs/sprints/README.md) | calendario, objetivo, historias y evidencia de cada sprint (0 a 4) |
| [`docs/manuales/`](docs/manuales/README.md) | manual de usuario por rol (Anexo 1) y manual del sistema: instalación, despliegue, respaldo y recuperación (Anexo 2) |
| [`docs/trazabilidad.md`](docs/trazabilidad.md) | épica → HU → CU → RF → criterios → pruebas → ramas y commits de las 41 historias |
| [`docs/modelos/`](docs/modelos/README.md) | índice de los diagramas UML por historia y convención de nombres |
| [`docs/reglas-de-negocio/`](docs/reglas-de-negocio/) | casos de uso, criterios de aceptación, actores, seguimiento y asignaciones por sprint |
| [`docs/AUTORIA_HISTORIAS.md`](docs/AUTORIA_HISTORIAS.md) | responsable de cada historia según Jira |
| [`docs/DOCUMENTACION_SQL.md`](docs/DOCUMENTACION_SQL.md) | qué guarda cada tabla del esquema |
| [`docs/GUIA_UI.md`](docs/GUIA_UI.md) | reglas de interfaz y atajos de teclado |
| [`docs/RAMA_PROTEGIDA.md`](docs/RAMA_PROTEGIDA.md) | regla de rama y tipos de prueba |

## Ramas y commits

- `main` es la rama integrada y desplegable; el trabajo entra por pull request.
- Las ramas de historia se nombran `HU-NN_Descripcion`.
- Los commits y PR citan la historia (`HU-NN` o su clave `AYD-NN` de Jira), de
  modo que la trazabilidad HU ↔ commit se pueda reconstruir con `git log`.
- `.mailmap` unifica las identidades de cada integrante en `git shortlog`.
