# Manual de usuario de SINCOCO

Aplicación: <https://d2u6xogluht7jo.cloudfront.net/login>

SINCOCO apoya a la Constructora XYZ en el control de proyectos, personal,
inventario de materiales y herramientas, proveedores, costos y auditoría. Este
manual explica qué puede hacer cada rol y cómo realizar las tareas principales.
Los permisos exactos de cada rol los define el administrador en la pantalla
*Roles y permisos*, así que el menú que ve una persona depende de los permisos
que tenga su rol.

## 1. Ingreso al sistema

1. Abra la dirección de la aplicación e inicie sesión con su usuario y contraseña.
2. Si olvidó la contraseña, use **¿Olvidó su contraseña?**: el sistema envía un
   código de un solo uso al correo registrado (si el correo no está
   configurado, el administrador entrega el código desde *Usuarios*).
3. El sistema permite **una sola sesión por cuenta**. Si ingresa desde otro
   navegador o equipo, la sesión anterior se cierra y se le avisa.
4. Para salir, use **Cerrar sesión** en la parte superior. *Mi información*
   permite ver y editar sus datos y cambiar la contraseña.

Captura: `img/01-login.png`.

## 2. La interfaz

- **Menú lateral** agrupado en *Operación*, *Inventario*, *Gestión* y
  *Sistema*. Solo aparecen las opciones permitidas para su rol. Se retrae con
  `Ctrl/Cmd + B`; con el teclado se recorre con `↑` `↓` `Inicio` `Fin`.
- **Filtros:** barra única con etiquetas y «Borrar filtros»; en el panel de
  filtros, `Ctrl/Cmd + Enter` aplica y cierra, y `Ctrl/Cmd + Mayús + L` borra todo.
- **Formularios** en panel lateral, con selectores que tienen buscador. `Esc`
  cierra ventanas y paneles.
- **Estados con color:** el estado de proyectos, incidencias y prioridades se
  distingue por color (por ejemplo, rojo para lo atrasado o crítico).
- **Dashboard** al ingresar, con los indicadores principales según el rol.

Captura: `img/02-dashboard.png`.

## 3. Roles y tareas

| Rol | Qué hace en el sistema |
|---|---|
| Administrador | Usuarios, roles y permisos, personal y su asignación, plan de trabajo, proveedores y servicios externos, auditoría |
| Gerente | Proyectos, clientes, personal, plan de trabajo, costos e indicadores, reportes, autorización de sobrecostos |
| Maestro de obra | Avance de actividades, evidencias, incidencias, solicitudes de materiales y herramientas, consumo de materiales, recepción de materiales en obra |
| Encargado de bodega | Catálogos de materiales y herramientas, aprobación y despacho de solicitudes, ingresos, traslados, devoluciones, préstamos y alertas de inventario |

### 3.1 Administrador

| Tarea | Dónde | Pasos |
|---|---|---|
| Crear un usuario | *Usuarios* | Nuevo → elegir el trabajador, el rol y los datos de acceso. Se puede bloquear, activar o editar después. |
| Ajustar permisos | *Roles y permisos* | Elegir el rol y marcar o desmarcar permisos. |
| Registrar personal | *Personal* | Nuevo → datos de contacto, cargo, especialidad y disponibilidad. Se da de baja sin borrar el historial. |
| Asignar personal a un proyecto | *Proyectos* → proyecto → *Acceso al proyecto* / asignaciones | Elegir trabajador, proyecto o actividad y fechas. Una asignación se puede extender sin perder el historial. |
| Registrar proveedores y servicios | *Proveedores* | Nuevo proveedor; luego *Servicios externos* con responsable, fechas y valor. Si el valor supera el presupuesto de la actividad, el servicio queda pendiente de autorización del gerente. |
| Consultar la auditoría | *Auditoría* | Filtrar por usuario, operación o fecha para ver quién hizo cada operación crítica. |

Capturas: `img/03-usuarios.png`, `img/04-roles-permisos.png`,
`img/05-personal.png`, `img/06-auditoria.png`.

### 3.2 Gerente

| Tarea | Dónde | Pasos |
|---|---|---|
| Registrar un proyecto | *Proyectos* → Nuevo | Datos generales, cliente, ubicación, fechas, responsable y presupuesto. |
| Definir el plan | Proyecto → plan de trabajo | Crear etapas y actividades con fechas y responsables, o aplicar una plantilla (vivienda, urbanización, edificio, remodelación). |
| Reprogramar fechas | Plan de trabajo → reprogramar | Indicar las nuevas fechas y el motivo. Las etapas posteriores se recalculan sin solaparse y las fechas originales se conservan. |
| Congelar o finalizar un proyecto | Proyecto → cambiar estado | Indicar el motivo. Un proyecto congelado o finalizado no admite nuevas asignaciones, salidas ni costos. Finalizar es irreversible y exige que no haya préstamos vigentes ni solicitudes pendientes. |
| Revisar costos y desviaciones | *Costos* | Costo real frente al presupuesto, con el desglose por materiales, servicios y compras y un semáforo de gravedad. |
| Autorizar un sobrecosto | Notificaciones / *Proveedores* | Autorizar o rechazar con observación el servicio que excede el presupuesto de la actividad. |
| Generar reportes | *Reportes* | Elegir filtros, ver la vista previa y exportar a PDF (documento imprimible), Excel o CSV. |

Capturas: `img/07-proyectos.png`, `img/08-plan-trabajo.png`, `img/09-costos.png`.

### 3.3 Maestro de obra

| Tarea | Dónde | Pasos |
|---|---|---|
| Registrar avance | Proyecto → actividad | Marcar los criterios de aceptación cumplidos; el avance de la actividad, la etapa y el proyecto se recalcula. Un avance menor al ya registrado se rechaza. |
| Adjuntar evidencias | Actividad → evidencias | Subir fotografías o documentos del avance. |
| Registrar una incidencia | *Incidencias* → Nueva | Tipo (avería, accidente o retraso), descripción y evidencia opcional. |
| Solicitar materiales | *Solicitudes* → Nueva | Proyecto, actividad, materiales y cantidades. Si excede lo presupuestado, el sistema pide confirmar y justificar. La solicitud queda pendiente para bodega. |
| Solicitar herramientas | *Solicitudes* → Nueva | Herramientas del catálogo para sus trabajadores, con proyecto y fecha requerida. |
| Registrar consumo | Proyecto → actividad → consumo de materiales | Material y cantidad realmente consumida en la actividad. |
| Confirmar recepción | *Movimientos* → pestaña *Recepción* | Validar las cantidades recibidas de una salida de materiales; si difieren de lo despachado, la observación es obligatoria. Al firmar, el acta queda inmutable. |

Capturas: `img/10-avance.png`, `img/11-incidencias.png`, `img/12-solicitud-materiales.png`,
`img/13-acta-recepcion.png`.

### 3.4 Encargado de bodega

| Tarea | Dónde | Pasos |
|---|---|---|
| Mantener el catálogo de materiales | *Materiales* | Código, categoría, unidad, costo de referencia y nivel mínimo. Los materiales se dan de baja, no se eliminan. |
| Mantener el catálogo de herramientas | *Herramientas* | Serial único, almacén y estado. El estado se puede cambiar a *En reparación* o *De baja* para evitar que se preste. |
| Aprobar y despachar una solicitud | *Solicitudes* | Abrir la solicitud, aprobar total o parcialmente (queda el saldo pendiente) y despachar. El solicitante recibe la notificación. |
| Registrar ingresos | *Movimientos* → pestaña *Ingresos* | Proveedor u orden de compra, cantidades y costo. |
| Trasladar o devolver materiales | *Movimientos* → pestañas *Traslados* y *Devoluciones* | Traslado entre almacenes o devolución de sobrantes a inventario. Las salidas se registran en la pestaña *Salidas*. |
| Prestar y recibir herramientas | *Herramientas* → préstamos | Entregar a un trabajador, registrar la devolución con su condición o reemplazar una herramienta averiada (genera la incidencia). |
| Atender alertas | *Alertas* | Revisar las alertas de stock mínimo y herramientas pendientes, y marcarlas como atendidas. |
| Calificar proveedores | *Proveedores* | Calificar puntualidad y calidad de un servicio finalizado o una entrega recibida; el promedio histórico aparece en el catálogo. |

Capturas: `img/14-materiales.png`, `img/15-herramientas.png`,
`img/16-solicitud-aprobacion.png`, `img/17-alertas.png`.

## 4. Mensajes frecuentes

| Mensaje o situación | Qué significa |
|---|---|
| «Sesión no válida» o «Su sesión se cerró» | Ingresó desde otro dispositivo o la sesión caducó; vuelva a iniciar sesión. |
| Error 403 o falta una opción del menú | Su rol no tiene ese permiso; pídalo al administrador. |
| 409 al reprogramar o solicitar | Una regla de negocio lo impide (actividad completada, exceso del presupuesto o del proyecto); el mensaje indica cómo continuar y qué confirmar. |
| Proyecto congelado o finalizado | No admite asignaciones, solicitudes, salidas ni nuevos costos; solo consulta. |

## 5. Buenas prácticas

- Registre las novedades el mismo día, para que el avance, los costos y las
  alertas reflejen la realidad.
- No comparta su cuenta: cada operación crítica queda en la auditoría con su
  usuario, fecha y hora.
- Cierre la sesión al terminar, sobre todo en equipos compartidos.
