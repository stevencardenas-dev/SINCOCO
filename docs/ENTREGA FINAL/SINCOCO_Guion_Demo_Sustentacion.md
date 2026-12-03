# SINCOCO · Guion de demostración en vivo

**Sustentación final · Análisis y Diseño de Sistemas · UFPS**

URL: <https://d2u6xogluht7jo.cloudfront.net/login> · Ensayado y verificado en la instancia pública el **3 de diciembre de 2026**.

Tres escenarios, tres usuarios y ocho módulos. Todo se ejecuta con clics en la interfaz: **no se usa la consola del navegador, ni peticiones HTTP a mano, ni scripts durante la presentación.** Duración prevista: 8 a 10 minutos.

---

## 1. Antes de empezar

| # | Comprobación | Cómo se ve |
|---|---|---|
| 1 | Abrir la URL e iniciar sesión como **maestro** | Llega al Dashboard con el menú Operación / Inventario / Gestión |
| 2 | Tener a mano los tres perfiles | `maestro` (maestro de obra), `bodega` (encargado de bodega), `gerente` (gerente) |
| 3 | Recordar la regla de **sesión única** | Hay una sola sesión por cuenta: **cerrar sesión con el ícono de salida de la barra superior antes de cambiar de perfil.** Si se intenta entrar con la sesión abierta, el sistema pide esperar 15 minutos |
| 4 | Pantalla completa y zoom al 100 % | Las tablas y los paneles laterales se leen bien a 1440 px de ancho |
| 5 | Ubicar la actividad de la demo | Proyectos → Edificio Residencial Los Álamos → Cronograma → **Mampostería bloque A** (Etapa 1 · Cimentación) |

> Si el demo se va a repetir (ensayo y luego presentación), ejecutar antes `deploy/preparar-demo-sustentacion.sh` desde el repositorio: restaura la existencia, borra las solicitudes de prueba y devuelve los criterios a cero. **No se ejecuta durante la sustentación.**

### Recursos preparados en la instancia pública

| Recurso | Nombre visible / identificador | Condición verificada |
|---|---|---|
| Proyecto | **Edificio Residencial Los Álamos · SEED-P01** (ID 7), EN_EJECUCION | 11 actividades, presupuesto $850.000.000; el maestro es responsable y el gerente tiene acceso |
| Etapa y actividad | Cimentación → **Mampostería bloque A** (ID 115), EN_PROCESO | 3 criterios de aceptación sin cumplir; 0 % de avance |
| Presupuesto de la actividad | **CEM-050 · 8 bolsas** | Pedir 10 dispara la alerta de exceso |
| Material | **CEM-050 · Cemento gris uso general 50 kg** (ID 2) | BOLSA · costo de referencia $32.000 · nivel mínimo 40 |
| Almacén y existencia | **Bodega central · ALM-CENTRAL** (ID 1) | **398 bolsas** de CEM-050 (518 en todas las bodegas) |
| Herramienta | **Taladro percutor · HR-0001** (ID 1), Bodega central | Estado BUENO · disponibilidad DISPONIBLE · prestable |
| Receptores | **Maestro Prueba** (trabajador ID 3) y Admin Prueba (ID 1) | Asignados al proyecto SEED-P01 |
| Costo base | SEED-P01 consolidado | **$2.125.000** · desviación −99,75 % · semáforo Normal |
| Cuentas | `maestro`, `bodega`, `gerente` | Claves de demostración del equipo (las mismas de siempre) |

Los códigos de solicitud (**SM-…** y **SH-…**) son correlativos: en la presentación saldrá uno nuevo, ese es el que se anota.

---

## 2. Escenario 1 · Maestro de obra: del plan al pedido

**Historias:** HU-21 (avance por criterios), HU-08 (solicitud de materiales con control de presupuesto), HU-30 (solicitud de herramienta).
**Módulos:** Proyectos → Plan de trabajo · Solicitudes → Materiales · Solicitudes → Herramientas.

### 1.1 Registrar avance con criterios de aceptación

1. Menú **Proyectos** → tarjeta **Edificio Residencial Los Álamos**.
2. Pestaña **Cronograma** → clic en **Mampostería bloque A** (aparece en la Etapa 1, Cimentación).
3. En el panel lateral, **Registrar avance**.
4. (Opcional) Escribir en *Observaciones del avance*: «Muros aplomados y mortero verificados en obra».
5. Marcar el criterio **«Muros aplomados y nivelados según planos»**.

**Resultado esperado:** aviso «Mampostería bloque A: avance de 0 % a 33 %…»; la actividad queda en **33,33 %** y el proyecto sube a **3,03 %**. El panel se cierra solo: es el comportamiento del producto (cada criterio se registra en su propio corte).

6. Volver a abrir la actividad → **Registrar avance** → marcar **«Mortero de pega con dosificación 1:4 verificada»**.

**Resultado esperado:** actividad **66,67 %** (2 de 3 criterios) y proyecto **6,06 %**.

> Mensaje para la mesa: el porcentaje no se digita; se calcula con los criterios cumplidos y se propaga a la etapa y al proyecto.

### 1.2 Pedir materiales y disparar el control de presupuesto

7. Menú **Solicitudes** → pestaña **Materiales** → **Nueva solicitud**.
8. Completar:
   - Proyecto: **Edificio Residencial Los Álamos**
   - Actividad: **Mampostería bloque A**
   - Material: **CEM-050 · Cemento gris uso general 50 kg**
   - Cantidad: **10**
   - Fecha requerida: vacía
9. Pulsar **Solicitar materiales**.

**Resultado esperado (control de negocio):** alerta ámbar «la cantidad solicitada supera lo presupuestado» con el detalle **presupuestado 8 · ya solicitado 0 · ahora solicita 10**. El botón de guardar queda bloqueado: **todavía no existe ninguna solicitud**.

10. Escribir en *Observaciones*: «Se requieren 2 bolsas adicionales por ajuste de obra».
11. Marcar **«Confirmo que necesito esta cantidad adicional…»** y pulsar **Solicitar materiales**.

**Resultado esperado:** aviso «Solicitud **SM-…** registrada (excede lo presupuestado): bodega fue notificada»; la fila queda **PENDIENTE** con la etiqueta **Excede lo presupuestado**. *Anotar el código.*

### 1.3 Pedir una herramienta (mismo pedido, otro inventario)

12. Pestaña **Herramientas** → **Nueva solicitud**.
13. Herramienta: **Taladro percutor (HR-0001)** · Proyecto: **Edificio Residencial Los Álamos** · Trabajador: **Maestro Prueba** · Fecha requerida **03/12/2026** · Devolución esperada **18/12/2026** · Observación: «Para el ajuste de mampostería del bloque A».
14. Pulsar **Solicitar**.

**Resultado esperado:** aviso con **SH-…** y la fila **Pendiente**. *Anotar el código.*

---

## 3. Escenario 2 · Bodega: atender el pedido y mover el inventario

**Historias:** HU-36 (aprobación y despacho con saldo), HU-26 (existencia por almacén), HU-19 (salidas), HU-11 (préstamo de herramienta).
**Módulos:** Solicitudes → Materiales · Materiales → Despachos · Movimientos → Salidas · Materiales → Almacenes · Herramientas → Préstamos y Entregados.

1. **Cerrar sesión** (ícono de salida, barra superior) e iniciar como **bodega**.

### 2.1 Aprobar menos de lo pedido

2. Menú **Solicitudes** → pestaña **Materiales** → buscar el código **SM-…** → **Ver**.
3. En el detalle, **Aprobar**. En la línea de CEM-050 cambiar la cantidad de 10 a **4**.
4. Confirmar **Aprobar**.

**Resultado esperado:** «Solicitud SM-… aprobada parcialmente: el resto queda como saldo pendiente y se avisó al solicitante»; estado **APROBADA PARCIAL** y saldo **6**. El detalle se cierra al recargar: volver a abrirlo con **Ver**.

### 2.2 Despachar y dejar constancia

5. Menú **Materiales** → pestaña **Despachos** → fila **SM-…** → **Ver materiales**.
6. **Despachar (incluye el saldo)** → Almacén de origen **Bodega central** · Entregado a **Maestro Prueba** · cantidad **4** → **Despachar**.

**Resultado esperado:** aviso de despacho registrado; estado **DESPACHADA PARCIAL**, 100 % de lo aprobado y saldo pendiente **6**.

7. Cerrar el detalle y pulsar el enlace **Ver constancia del despacho**.

**Resultado esperado:** Movimientos → Salidas muestra **SA-…** por **$128.000** del proyecto Edificio Residencial Los Álamos (4 bolsas × $32.000).

### 2.3 La existencia cambió en la bodega

8. Menú **Materiales** → pestaña **Almacenes** (abre en Bodega central) → fila **CEM-050**.

**Resultado esperado:** **394 bolsas** en este almacén (eran 398) y **514** en todas las bodegas (eran 518). La regla que se muestra es el descuento de 4.

### 2.4 Entregar la herramienta solicitada

9. Menú **Herramientas** → pestaña **Préstamos**: solo las solicitudes por aprobar y entregar.
10. Fila **SH-…** → **Ver** → **Aprobar**.
11. Reabrir la solicitud → **Entregar** → fecha estimada **18/12/2026** · observación «Entregado con estuche y broca de repuesto» → **Registrar entrega**.

**Resultado esperado:** aviso de entrega registrada; la solicitud desaparece de **Préstamos**.

12. Pestaña **Entregados** (al lado de Préstamos).

**Resultado esperado:** el préstamo **Taladro percutor (HR-0001) · Maestro Prueba · ACTIVO**, entregado hoy con devolución estimada **18/12/2026**. En el catálogo (pestaña **Herramientas**), la herramienta queda **Prestada**.

> Son dos pestañas y no dos tablas en la misma sección: **Préstamos** es el trabajo pendiente de bodega (aprobar y entregar) y **Entregados** es el historial de lo que ya salió, con la devolución y sus novedades.

---

## 4. Escenario 3 · Gerente: costo real, desviación y reporte

**Historias:** HU-15 (costo consolidado), HU-39 (desviación con semáforo), reportes por proyecto y recurso.
**Módulos:** Dashboard · Costos · Reportes.

1. **Cerrar sesión** e iniciar como **gerente**.
2. **Dashboard**: lectura rápida de avance total, alertas activas y costo consolidado de la constructora.
3. Menú **Costos** → fila **Edificio Residencial Los Álamos (SEED-P01)** → **Consolidar**.

**Resultado esperado:** el costo real pasa de **$2.125.000** a **$2.253.000**: las 4 bolsas despachadas suman **$128.000**. Desviación **−99,73 % · Normal** (proyecto con holgura de presupuesto).

4. Pulsar **Desglose**.

**Resultado esperado:** materiales despachados **$1.253.000 (56 %)** · servicios externos **$0** · órdenes de compra **$1.000.000 (44 %)** · costo real **$2.253.000** · diferencia **−$847.747.000 disponible**. El corte queda firmado «por gerente».

5. Menú **Reportes** → Tipo de recurso **Materiales** · Proyecto **SEED-P01 · Edificio Residencial Los Álamos** → **Generar**.

**Resultado esperado (el reporte cuadra con Costos):** **Costo total despachado $1.753.000** · **Devoluciones aptas (se descuentan) $500.000** · **Costo neto de materiales $1.253.000**, la misma cifra del desglose del paso anterior. El detalle tiene **7 líneas despachadas**.

> Para la mesa: el total de la tabla es lo que salió del almacén; lo que volvió en buen estado se resta en el resumen, y por eso el costo de materiales es el neto. Una devolución no apta se registra igual, pero no rebaja el costo.

6. **Exportar Excel** (descarga `reporte-materiales-2026-…​.xls`) y **Exportar CSV**. **PDF / imprimir** abre el diálogo de impresión: «Guardar como PDF».

**Cierre (una frase):** «Una actividad avanza por criterios, el pedido se controla contra su presupuesto, bodega lo atiende dejando constancia, el inventario cambia y el gerente decide con el costo real y su reporte».

---

## 5. Módulos e historias cubiertos

| Escenario | Usuario | Módulos | Historias / reglas |
|---|---|---|---|
| 1 | Maestro de obra | Proyectos → Plan · Solicitudes (Materiales y Herramientas) | HU-21, HU-08, HU-30 · alerta de exceso con confirmación |
| 2 | Encargado de bodega | Solicitudes · Materiales (Despachos y Almacenes) · Movimientos · Herramientas (Préstamos y Entregados) | HU-36, HU-26, HU-19, HU-11 · saldo pendiente y constancia |
| 3 | Gerente | Dashboard · Costos · Reportes | HU-15, HU-39 · consolidación y exportación |

**Total:** 3 usuarios, 8 módulos, 3 documentos generados (salida, préstamo y reporte).

---

## 6. Contingencias (sin tocar la consola)

| Situación | Qué hacer |
|---|---|
| «Esta cuenta ya tiene una sesión abierta…» | Cerrar la pestaña donde quedó la sesión y esperar 15 minutos, o continuar con el perfil que ya está abierto. No cambiar de usuario sin cerrar sesión |
| La existencia no dice 398 | Anotar el valor visible: la demostración es que **baja 4**. Si el almacén no tiene 4 bolsas, usar Bodega de obra 1 (120 bolsas) como origen |
| El costo no cambia al consolidar | Consolidar **después** del despacho; si se consolidó antes, volver a pulsar **Consolidar** |
| El código SM/SH no coincide con el anotado | Es normal: el consecutivo avanza. Buscar por la actividad «Mampostería bloque A» |
| Se repite el demo | Antes de la presentación, ejecutar `deploy/preparar-demo-sustentacion.sh` (restaura la línea base) |
| El gerente ve solo unos proyectos en Costos | Es el alcance por proyecto (HU-16/HU-39): el gerente ve los proyectos donde es responsable o está asignado, no los 20 de la instancia. Con los tres perfiles de la demo alcanza: SEED-P01 está en esa lista |
| La red falla | Se adjuntan capturas del ensayo en `docs/ENTREGA FINAL/capturas-demo/` (3 dic 2026); el guion indica el resultado exacto de cada paso |

---

## 7. Resumen por rol

Un paso por línea, en el orden en que se ejecuta. La columna **Resultado** es lo que se obtuvo en la instancia pública el 3 de diciembre de 2026 y lo que debe volver a verse en la presentación.

### 7.1 Maestro de obra · pedir

**Módulos:** Proyectos (plan de trabajo) · Solicitudes (Materiales y Herramientas).

| Paso | Dónde | Resultado esperado |
|---|---|---|
| Marca el criterio «Muros aplomados y nivelados según planos» (HU-21) | Proyectos → Los Álamos → Cronograma → Mampostería bloque A → Registrar avance | Actividad **33,33 %** · proyecto **3,03 %** |
| Marca el criterio «Mortero de pega con dosificación 1:4 verificada» (HU-21) | Igual que el anterior | Actividad **66,67 %** (2 de 3) · proyecto **6,06 %** |
| Pide **10 bolsas** de CEM-050 cuando el presupuesto es **8** (HU-08) | Solicitudes → Materiales → Nueva solicitud | Alerta ámbar «presupuestado 8 · ya solicitado 0 · ahora solicita 10»; **no crea nada** |
| Confirma la cantidad adicional (HU-08) | Misma pantalla, casilla de confirmación y observación | **SM-…** PENDIENTE · etiqueta «Excede lo presupuestado» |
| Pide el taladro **HR-0001** para el 18/12/2026 (HU-30) | Solicitudes → Herramientas → Nueva solicitud | **SH-…** PENDIENTE, con proyecto, trabajador y devolución esperada |

### 7.2 Bodega · atender

**Módulos:** Solicitudes · Materiales (Despachos y Almacenes) · Movimientos · Herramientas (Préstamos y Entregados).

| Paso | Dónde | Resultado esperado |
|---|---|---|
| Aprueba **4** de las 10 bolsas (HU-36) | Solicitudes → Materiales → buscar **SM-…** → Ver → Aprobar | APROBADA PARCIAL · saldo **6** |
| Despacha las 4 al Maestro Prueba (HU-36) | Materiales → Despachos → **SM-…** → Despachar | DESPACHADA PARCIAL · constancia **SA-…** por **$128.000** |
| Revisa la existencia (HU-26) | Materiales → Almacenes → CEM-050 | Central **398 → 394** bolsas · total **518 → 514** |
| Aprueba la solicitud de herramienta (HU-11) | Herramientas → **Préstamos** → **SH-…** → Aprobar | APROBADA, lista para entregar |
| Entrega el taladro (HU-30) | Misma fila → Entregar → devolución **18/12/2026** | Aviso de entrega; la solicitud sale de **Préstamos** |
| Comprueba el préstamo y el catálogo | Herramientas → **Entregados** · Herramientas | Préstamo **ACTIVO** de Maestro Prueba · herramienta **Prestada** |

### 7.3 Gerente · decidir

**Módulos:** Dashboard · Costos · Reportes.

| Paso | Dónde | Resultado esperado |
|---|---|---|
| Lee el tablero | Dashboard | Avance total, alertas activas y costo consolidado de la constructora |
| Consolida SEED-P01 (HU-15) | Costos → fila SEED-P01 → Consolidar | **$2.125.000 → $2.253.000** (+$128.000) · **−99,73 %** · Normal |
| Abre el desglose (HU-39) | Costos → Desglose | Materiales **$1.253.000** · servicios $0 · órdenes **$1.000.000** · diferencia −$847.747.000 |
| Genera el reporte de materiales (HU-25) | Reportes → Materiales → SEED-P01 → Generar | Despachado **$1.753.000** − devoluciones aptas **$500.000** = neto **$1.253.000** |
| Exporta | Reportes → Exportar Excel / CSV · PDF / imprimir | Archivo descargado o diálogo de impresión |

> Las tres tablas reemplazan la lista suelta de comprobaciones: los valores son los mismos que se midieron en el ensayo.

> Después de este ensayo se agregaron dos cosas que este guion ya usa: la pestaña **Entregados** (Préstamos quedó solo con lo pendiente de entregar) y la línea **Devoluciones aptas / Costo neto** en el reporte de materiales. Si la pantalla todavía muestra una sola pestaña **Préstamos** y el reporte no trae la línea de devoluciones, la instancia no tiene la versión más reciente: pida el despliegue (Actions → **Desplegar SINCOCO**).

> Lo que se corrigió respecto al guion anterior: la demo ya no depende de la consola del navegador ni de peticiones a la API. Los controles de permisos (403) y de proyecto finalizado (409) se retiran de la presentación: se verifican en las pruebas automatizadas y en la sección de calidad, no en vivo.
