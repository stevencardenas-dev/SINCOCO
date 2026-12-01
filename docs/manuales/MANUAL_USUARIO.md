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

![Dashboard del administrador](img/02-dashboard.png)

*Figura 1. Dashboard con avance total, alertas activas, costo consolidado y proyectos.*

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

![Roles y permisos](img/04-roles-permisos.png)

*Figura 2. Pantalla Roles y permisos: matriz rol → permiso y cuentas por rol.*

### 3.2 Gerente

| Tarea | Dónde | Pasos |
|---|---|---|
| Registrar un proyecto | *Proyectos* → Nuevo | Datos generales, cliente, ubicación, fechas, responsable y presupuesto. |
| Definir el plan | Proyecto → plan de trabajo | Crear etapas y actividades con fechas y responsables, o aplicar una plantilla (vivienda, urbanización, edificio, remodelación). |
| Reprogramar fechas | Plan de trabajo → reprogramar | Indicar las nuevas fechas y el motivo. Las etapas posteriores se recalculan sin solaparse y las fechas originales se conservan. |
| Congelar o finalizar un proyecto | Proyecto → cambiar estado | Indicar el motivo. Un proyecto congelado o finalizado no admite nuevas asignaciones, salidas ni costos. Finalizar es irreversible y exige que no haya préstamos vigentes ni solicitudes pendientes. |
| Revisar costos y desviaciones | *Costos* | Costo real frente al presupuesto, con el desglose por materiales, servicios y compras y un semáforo de gravedad. |
| Autorizar un sobrecosto | *Proveedores* → Servicios externos | En «Avisos de sobrecosto sin leer» aparece cada servicio pendiente, con el presupuesto disponible, el valor contratado y el exceso. Se autoriza o se rechaza con observación para que el administrador reajuste el monto, y el aviso se marca como leído. |
| Generar reportes | *Reportes* | Elegir filtros, ver la vista previa y exportar a PDF (documento imprimible), Excel o CSV. |

![Proyectos](img/07-proyectos.png)

*Figura 3. Listado de proyectos en tarjetas, con estado y avance.*

![Formulario Registrar proyecto](img/35-admin-nuevo-proyecto.png)

*Figura 4. Proyectos → Nuevo: código, nombre, cliente, responsable, fechas programadas, ubicación, presupuesto inicial y descripción. El proyecto queda en estado de planificación.*

![Dashboard del gerente](img/20-gerente-dashboard.png)

*Figura 5. Dashboard del gerente: solo muestra los proyectos que le corresponden.*

![Costos por proyecto](img/21-gerente-costos.png)

*Figura 6. Costos por proyecto: presupuesto, costo real y desviación con semáforo (normal o crítica).*

![Avisos de sobrecosto](img/22-gerente-sobrecosto.png)

*Figura 7. Proveedores y servicios: avisos de sobrecosto pendientes de autorización.*

![Incidencias de obra](img/23-gerente-incidencias.png)

*Figura 8. Incidencias de obra con severidad y estado, y la acción «Dar seguimiento».*

![Reportes](img/19-reportes.png)

*Figura 9. Reportes: filtros y exportación a Excel, PDF o CSV.*

### 3.3 Maestro de obra

Su menú incluye Dashboard, Proyectos (solo los que tiene asignados), Herramientas, Solicitudes, Movimientos (pestaña Recepción) e Incidencias.

| Tarea | Dónde | Pasos |
|---|---|---|
| Registrar avance | Proyecto → actividad | Marcar los criterios de aceptación cumplidos; el avance de la actividad, la etapa y el proyecto se recalcula. Un avance menor al ya registrado se rechaza. |
| Adjuntar evidencias | Actividad → evidencias | Subir fotografías o documentos del avance. |
| Registrar una incidencia | *Incidencias* → Nueva | Tipo (avería, accidente o retraso), descripción y evidencia opcional. |
| Solicitar materiales | *Solicitudes* → pestaña *Materiales* → Nueva | Proyecto, actividad, materiales y cantidades. Si excede lo presupuestado, el sistema pide confirmar y justificar. La solicitud queda pendiente para bodega. |
| Solicitar herramientas | *Solicitudes* → pestaña *Herramientas* → Nueva | Herramientas del catálogo para sus trabajadores, con proyecto y fecha requerida. |
| Registrar consumo | Proyecto → actividad → consumo de materiales | Material y cantidad realmente consumida en la actividad. |
| Confirmar recepción | *Movimientos* → pestaña *Recepción* | Validar las cantidades recibidas de una salida de materiales; si difieren de lo despachado, la observación es obligatoria. Al firmar, el acta queda inmutable. |

![Dashboard del maestro de obra](img/24-maestro-dashboard.png)

*Figura 10. Dashboard del maestro de obra: sus proyectos y las alertas que le corresponden.*

![Proyectos del maestro de obra](img/25-maestro-proyectos.png)

*Figura 11. Proyectos: solo ve los proyectos donde está asignado.*

![Solicitudes del maestro de obra](img/26-maestro-solicitudes.png)

*Figura 12. Solicitudes de herramientas y de materiales (pestañas) con su estado y quién las autorizó.*

![Formulario Nueva solicitud de herramienta](img/36-maestro-nueva-solicitud.png)

*Figura 13. Solicitudes → Nueva solicitud: herramienta disponible, proyecto, trabajador destinatario, fecha requerida, devolución esperada y observaciones. Queda pendiente de aprobación por bodega.*

![Actas de recepción](img/27-maestro-recepcion.png)

*Figura 14. Movimientos → Recepción: actas pendientes y firmadas de lo despachado por bodega.*

![Firma del acta de recepción](img/37-maestro-firma-acta.png)

*Figura 15. Movimientos → Recepción → Revisar y firmar: cantidad recibida por material, observaciones y firma. La firma queda con usuario, fecha y hora, y después el acta no admite cambios.*

![Incidencias del maestro de obra](img/28-maestro-incidencias.png)

*Figura 16. Incidencias de obra: registro y seguimiento hasta su resolución.*

### 3.4 Encargado de bodega

| Tarea | Dónde | Pasos |
|---|---|---|
| Mantener el catálogo de materiales | *Materiales* | Código, categoría, unidad, costo de referencia y nivel mínimo. Los materiales se dan de baja, no se eliminan. |
| Mantener el catálogo de herramientas | *Herramientas* | Serial único, almacén y estado. El estado se puede cambiar a *En reparación* o *De baja* para evitar que se preste. |
| Aprobar y despachar una solicitud de materiales | *Materiales* → pestaña *Despachos* | La pantalla indica «Apruebe las solicitudes, despache y cierre los saldos pendientes»: aprobar total o parcialmente (queda el saldo), despachar lo aprobado y cerrar el saldo. El despacho genera el acta de recepción y notifica al solicitante. En *Solicitudes* se consultan y siguen las solicitudes de herramientas y de materiales. |
| Revisar diferencias de recepción | *Materiales* → *Despachos* | Cuando el maestro recibe una cantidad distinta de la despachada, aparece una notificación «Diferencia en la recepción» que se marca como leída. |
| Registrar órdenes de compra | *Compras* → Nueva orden | Proveedor, proyecto y materiales pedidos; la orden sigue su estado hasta quedar recibida. |
| Registrar ingresos | *Movimientos* → pestaña *Ingresos* | Proveedor u orden de compra, cantidades y costo. |
| Trasladar o devolver materiales | *Movimientos* → pestañas *Traslados* y *Devoluciones* | Traslado entre almacenes o devolución de sobrantes a inventario. Las salidas se registran en la pestaña *Salidas*. |
| Prestar y recibir herramientas | *Herramientas* → pestaña *Préstamos* | Entregar a un trabajador, registrar la devolución con su condición o reemplazar una herramienta averiada (genera la incidencia). |
| Atender alertas | *Alertas* | Revisar las alertas de stock mínimo y herramientas pendientes, y marcarlas como atendidas. |
| Calificar proveedores | *Proveedores* | Calificar puntualidad y calidad de un servicio finalizado o una entrega recibida; el promedio histórico aparece en el catálogo. |

![Catálogo de materiales](img/14-materiales.png)

*Figura 17. Catálogo de materiales, con pestañas Catálogo, Almacenes y Despachos.*

![Catálogo de herramientas](img/15-herramientas.png)

*Figura 18. Herramientas, con pestañas Herramientas, Almacenes y Préstamos.*

![Movimientos de inventario](img/18-movimientos.png)

*Figura 19. Movimientos: Ingresos, Salidas, Devoluciones, Traslados y Recepción.*

![Alertas](img/17-alertas.png)

*Figura 20. Alertas pendientes de stock, actividades atrasadas y herramientas.*

![Dashboard de bodega](img/29-bodega-dashboard.png)

*Figura 21. Dashboard del encargado de bodega: alertas de solicitudes, herramientas e incidencias.*

![Órdenes de compra](img/30-bodega-compras.png)

*Figura 22. Compras: órdenes de compra a proveedores con su estado.*

![Recepción vista por bodega](img/31-bodega-recepcion.png)

*Figura 23. Recepción vista por bodega: el acta nace al despachar una solicitud aprobada.*

![Despachos de materiales](img/32-bodega-despachos.png)

*Figura 24. Materiales → Despachos: aprobación, despacho por solicitud y avisos de diferencias de recepción.*

![Préstamos de herramientas](img/33-bodega-prestamos.png)

*Figura 25. Herramientas → Préstamos: solicitudes por entregar con su estado, proyecto y autorizante.*

![Formulario de nueva orden de compra](img/34-bodega-nueva-orden.png)

*Figura 26. Compras → Nueva orden: proveedor, proyecto, fecha de entrega estimada, materiales con cantidad y precio unitario; se puede guardar como borrador o enviar a aprobación.*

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

## 6. Nota sobre las capturas

Las capturas corresponden a las sesiones de administrador, gerente, maestro de
obra y encargado de bodega sobre la versión desplegada (30 de noviembre de
2026). No se incluyen pantallas con datos personales (*Usuarios*, *Personal*,
*Auditoría*). Los formularios de nuevo proyecto, nueva orden de compra, nueva
solicitud y firma de acta se capturaron llenos con datos de ejemplo y sin
guardar ni firmar, para no crear registros en producción; los campos de cliente,
responsable y trabajador destinatario se dejaron vacíos para no mostrar datos de
personas.
