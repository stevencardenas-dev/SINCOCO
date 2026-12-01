# Trazabilidad

Cadena **Épica → HU → CU → RF → criterios → pruebas → ramas y commits** de las 41 historias. Se genera a partir de:

- Jira (proyecto AYD), vía [`SEGUIMIENTO_HU.md`](reglas-de-negocio/SEGUIMIENTO_HU.md): sprint, puntos y responsable.
- [`CASOS_DE_USO.md`](reglas-de-negocio/CASOS_DE_USO.md) (CU-NN ↔ HU-NN, épicas) y [`HU_CRITERIOS_ACEPTACION.md`](reglas-de-negocio/HU_CRITERIOS_ACEPTACION.md) (criterios).
- [`linea-base/TRAZABILIDAD_PRIMERA_ENTREGA.md`](linea-base/TRAZABILIDAD_PRIMERA_ENTREGA.md): RF de HU-01 a HU-30.
- Carpetas `backend/test/` y `tests/`, ramas remotas `HU-NN_*` y el historial de git (commits cuyo mensaje cita la HU).

Para el detalle por clase y endpoint de cada HU ver [`TRAZABILIDAD_UML.md`](TRAZABILIDAD_UML.md).

## Equivalencia de identificadores

| En Jira | En el lineamiento | Regla |
|---|---|---|
| `AYD-NN` (clave de la historia) | clave de la HU en el tablero | cada HU tiene su `AYD-NN` en la tabla A |
| `HU-NN` | `PROY-NN` / historia | mismo número que `CU-NN` |
| Épica de Jira | `EP-NN` | EP-01 a EP-12, ver `HU_CRITERIOS_ACEPTACION.md` |

## A. Requisitos

| HU | Jira | Épica | CU | RF | Criterios | Sprint | Pts | Responsable |
|---|---|---|---|---|---|---|---|---|
| HU-01 | [AYD-13](https://grupo7-constructora.atlassian.net/browse/AYD-13) | EP-01 | CU-01 | RF01 | 6 | 1 | 5 | Alvaro Portillo |
| HU-02 | [AYD-14](https://grupo7-constructora.atlassian.net/browse/AYD-14) | EP-02 | CU-02 | RF02 | 5 | 1 | 3 | Jimmy Bonilla |
| HU-03 | [AYD-15](https://grupo7-constructora.atlassian.net/browse/AYD-15) | EP-02 | CU-03 | RF03 | 5 | 1 | 5 | Angel Vesga |
| HU-04 | [AYD-16](https://grupo7-constructora.atlassian.net/browse/AYD-16) | EP-03 | CU-04 | RF06 | 4 | 1 | 3 | Gian Abril |
| HU-05 | [AYD-17](https://grupo7-constructora.atlassian.net/browse/AYD-17) | EP-03 | CU-05 | RF07 | 4 | 2 | 3 | Gian Abril |
| HU-06 | [AYD-18](https://grupo7-constructora.atlassian.net/browse/AYD-18) | EP-03 | CU-06 | RF08 | 4 | 4 | 2 | Juan Llanos |
| HU-07 | [AYD-19](https://grupo7-constructora.atlassian.net/browse/AYD-19) | EP-04 | CU-07 | RF09 | 4 | 2 | 3 | Juan Llanos |
| HU-08 | [AYD-20](https://grupo7-constructora.atlassian.net/browse/AYD-20) | EP-04 | CU-08 | RF36 | 4 | 3 | 5 | Angel Vesga |
| HU-09 | [AYD-21](https://grupo7-constructora.atlassian.net/browse/AYD-21) | EP-04 | CU-09 | RF13 | 4 | 3 | 3 | Alvaro Portillo |
| HU-10 | [AYD-22](https://grupo7-constructora.atlassian.net/browse/AYD-22) | EP-05 | CU-10 | RF15 | 4 | 2 | 3 | Kevin Marín |
| HU-11 | [AYD-23](https://grupo7-constructora.atlassian.net/browse/AYD-23) | EP-05 | CU-11 | RF16 | 4 | 3 | 3 | Kevin Marín |
| HU-12 | [AYD-24](https://grupo7-constructora.atlassian.net/browse/AYD-24) | EP-05 | CU-12 | RF17 | 4 | 3 | 3 | Gian Abril |
| HU-13 | [AYD-25](https://grupo7-constructora.atlassian.net/browse/AYD-25) | EP-06 | CU-13 | RF19 + RF20 | 4 | 2 | 3 | Juan Llanos |
| HU-14 | [AYD-26](https://grupo7-constructora.atlassian.net/browse/AYD-26) | EP-07 | CU-14 | RF22 | 4 | 2 | 3 | Angel Vesga |
| HU-15 | [AYD-27](https://grupo7-constructora.atlassian.net/browse/AYD-27) | EP-08 | CU-15 | RF26 | 4 | 4 | 8 | Kevin Marín |
| HU-16 | [AYD-28](https://grupo7-constructora.atlassian.net/browse/AYD-28) | EP-08 | CU-16 | RF27 + RF28 | 4 | 4 | 8 | Kevin Marín |
| HU-17 | [AYD-29](https://grupo7-constructora.atlassian.net/browse/AYD-29) | EP-09 | CU-17 | RF31 | 4 | 2 | 5 | Alvaro Portillo |
| HU-18 | [AYD-30](https://grupo7-constructora.atlassian.net/browse/AYD-30) | EP-09 | CU-18 | RF32 + RF34 | 4 | 1 | 3 | Juan Llanos |
| HU-19 | [AYD-31](https://grupo7-constructora.atlassian.net/browse/AYD-31) | EP-04 | CU-19 | RF10 | 4 | 3 | 5 | Alvaro Portillo |
| HU-20 | [AYD-32](https://grupo7-constructora.atlassian.net/browse/AYD-32) | EP-04 | CU-20 | RF12 | 4 | 3 | 5 | Jimmy Bonilla |
| HU-21 | [AYD-33](https://grupo7-constructora.atlassian.net/browse/AYD-33) | EP-10 | CU-21 | RF04 | 4 | 2 | 5 | Jimmy Bonilla |
| HU-22 | [AYD-34](https://grupo7-constructora.atlassian.net/browse/AYD-34) | EP-10 | CU-22 | RF05 | 4 | 4 | 3 | Angel Vesga |
| HU-23 | [AYD-35](https://grupo7-constructora.atlassian.net/browse/AYD-35) | EP-11 | CU-23 | RF23 | 4 | 3 | 3 | Jimmy Bonilla |
| HU-24 | [AYD-36](https://grupo7-constructora.atlassian.net/browse/AYD-36) | EP-11 | CU-24 | RF24 + RF25 | 4 | 4 | 5 | Jimmy Bonilla |
| HU-25 | [AYD-37](https://grupo7-constructora.atlassian.net/browse/AYD-37) | EP-12 | CU-25 | RF29 + RF30 | 4 | 4 | 8 | Alvaro Portillo |
| HU-26 | [AYD-38](https://grupo7-constructora.atlassian.net/browse/AYD-38) | EP-04 | CU-26 | RF11 | 4 | 3 | 5 | Kevin Marín |
| HU-27 | [AYD-39](https://grupo7-constructora.atlassian.net/browse/AYD-39) | EP-05 | CU-27 | RF18 | 4 | 4 | 2 | Juan Llanos |
| HU-28 | [AYD-40](https://grupo7-constructora.atlassian.net/browse/AYD-40) | EP-06 | CU-28 | RF21 | 4 | 2 | 3 | Jimmy Bonilla |
| HU-29 | [AYD-41](https://grupo7-constructora.atlassian.net/browse/AYD-41) | EP-04 | CU-29 | RF14 | 4 | 3 | 5 | Gian Abril |
| HU-30 | [AYD-42](https://grupo7-constructora.atlassian.net/browse/AYD-42) | EP-05 | CU-30 | RF35 | 4 | 2 | 5 | Kevin Marín |
| HU-31 | [AYD-45](https://grupo7-constructora.atlassian.net/browse/AYD-45) | EP-03 | CU-31 | RF07 | 6 | 2 | 3 | Alvaro Portillo |
| HU-32 | [AYD-48](https://grupo7-constructora.atlassian.net/browse/AYD-48) | EP-06 | CU-32 | RF21, RF33 *(propuesto)* | 5 | 4 | 3 | Jimmy Bonilla |
| HU-33 | [AYD-46](https://grupo7-constructora.atlassian.net/browse/AYD-46) | EP-03 | CU-33 | RF06 | 6 | 2 | 3 | Gian Abril |
| HU-34 | [AYD-47](https://grupo7-constructora.atlassian.net/browse/AYD-47) | EP-02 | CU-34 | RF03 | 7 | 2 | 5 | Angel Vesga |
| HU-35 | [AYD-49](https://grupo7-constructora.atlassian.net/browse/AYD-49) | EP-05 | CU-35 | RF16 | 7 | 3 | 3 | Juan Llanos |
| HU-36 | [AYD-50](https://grupo7-constructora.atlassian.net/browse/AYD-50) | EP-04 | CU-36 | RF36 | 6 | 3 | 5 | Angel Vesga |
| HU-37 | [AYD-51](https://grupo7-constructora.atlassian.net/browse/AYD-51) | EP-05 | CU-37 | RF15 | 6 | 3 | 3 | Juan Llanos |
| HU-38 | [AYD-52](https://grupo7-constructora.atlassian.net/browse/AYD-52) | EP-02 | CU-38 | RF02, RF31 *(propuesto)* | 7 | 4 | 5 | Gian Abril |
| HU-39 | [AYD-53](https://grupo7-constructora.atlassian.net/browse/AYD-53) | EP-08 | CU-39 | RF27, RF28 *(propuesto)* | 6 | 4 | 5 | Gian Abril |
| HU-40 | [AYD-54](https://grupo7-constructora.atlassian.net/browse/AYD-54) | EP-04 | CU-40 | RF11, RF33 *(propuesto)* | 6 | 4 | 3 | Angel Vesga |
| HU-41 | [AYD-55](https://grupo7-constructora.atlassian.net/browse/AYD-55) | EP-06 | CU-41 | RF19, RF27 *(propuesto)* | 5 | 4 | 3 | Alvaro Portillo |

## B. Implementación y evidencia

| HU | Pruebas backend | Pruebas e2e / API | Ramas | Commits | UML |
|---|---|---|---|---|---|
| HU-01 | — | `test_hu01_permisos.py` | — | 19 | — |
| HU-02 | — | `test_proyectos_hu02.py`, `test_ui_hu02_acceso.py`, `test_ui_hu02_proyecto.py` | — | 24 | — |
| HU-03 | — | `test_hu03_plan.py`, `test_hu03_plantillas.py`, `test_ui_hu03_plan.py` | — | 8 | — |
| HU-04 | — | `test_hu04_editar_personal.py`, `test_hu04_personal.py`, `test_ui_hu04_personal.py` | — | 14 | — |
| HU-05 | `hu05_asignaciones.test.js`, `hu05_cierre_automatico.test.js`, `hu05_concurrencia_asignaciones.test.js` | — | — | 23 | — |
| HU-06 | `hu06_historial_asignaciones.test.js` | — | `HU-06_ExportarPdfReal`, `HU-06_HistorialAsignaciones` | 5 | Drive S4 |
| HU-07 | `hu07_existencias_almacen.test.js`, `hu07_materiales.test.js` | — | — | 19 | — |
| HU-08 | `hu08_presupuesto_materiales.test.js`, `hu08_solicitud_materiales.test.js` | — | — | 17 | Drive S3 |
| HU-09 | `hu09_devolucion_materiales.test.js` | — | — | 2 | Drive S3 |
| HU-10 | `hu10_herramientas.test.js`, `hu10_herramientas_consulta.test.js` | — | — | 20 | — |
| HU-11 | `hu11_entrega_herramientas.test.js` | — | — | 9 | Drive S3 |
| HU-12 | `hu12_devolucion_herramienta.test.js` | — | — | 6 | Drive S3 |
| HU-13 | `hu13_proveedores.test.js` | `test_hu13_proveedores.py` | — | 14 | — |
| HU-14 | `hu14_incidencias.test.js` | — | — | 8 | — |
| HU-15 | `hu15_consolidacion_costos.test.js` | — | `HU-15_ConsolidacionCostos` | 7 | Drive S4 |
| HU-16 | `hu16_dashboard_indicadores.test.js` | — | `HU-16_DashboardIndicadores` | 7 | Drive S4 |
| HU-17 | `hu17_auditoria.test.js` | `test_hu17_auditoria.py`, `test_ui_hu17_auditoria.py` | — | 32 | Drive S3 |
| HU-18 | — | `test_hu18_baja_logica.py`, `test_ui_hu18_baja.py` | — | 13 | — |
| HU-19 | `hu19_ingreso_materiales.test.js` | — | — | 10 | Drive S3 |
| HU-20 | `hu20_consumo_materiales.test.js` | — | — | 2 | Drive S3 |
| HU-21 | `hu21_avance.test.js` | — | — | 28 | — |
| HU-22 | `hu22_acceso_evidencias.test.js`, `hu22_evidencias_avance.test.js` | — | `HU-22_EvidenciasAvance` | 13 | pendiente |
| HU-23 | `hu23_alerta_stock_minimo.test.js` | — | — | 6 | Drive S3 |
| HU-24 | `hu24_alertas_atrasos.test.js` | — | `HU-24_AlertasAtrasos` | 8 | pendiente |
| HU-25 | `hu25_reportes.test.js` | — | `HU-25_ReportesExportables` | 6 | pendiente |
| HU-26 | `hu26_salidas_materiales.test.js` | — | — | 7 | Drive S3 |
| HU-27 | `hu27_historial_herramientas.test.js` | — | `HU-27_HistorialHerramientas`, `HU-27_HistorialPatronesUso` | 2 | Drive S4 |
| HU-28 | `hu28_servicios_externos.test.js` | — | — | 12 | — |
| HU-29 | `hu29_traslado_materiales.test.js` | — | — | 9 | Drive S3 |
| HU-30 | `hu30_solicitud_herramientas.test.js` | — | — | 13 | Drive S3 |
| HU-31 | — | `test_hu31_extension_asignacion.py`, `test_ui_hu31_extension_asignacion.py` | — | 19 | — |
| HU-32 | `hu32_autorizacion_sobrecosto.test.js` | — | `HU-32_AutorizacionSobrecosto` | 7 | pendiente |
| HU-33 | — | `test_hu33_disponibilidad.py` | — | 5 | Drive S3 |
| HU-34 | `hu34_autorizado_por.test.js`, `hu34_reprogramacion.test.js`, `hu34_transaccion_reprogramacion.test.js` | `test_hu34_reprogramacion.py` | `HU-34_TrazabilidadUML` | 41 | Drive S3 |
| HU-35 | `hu35_reemplazo_herramienta.test.js` | — | — | 4 | Drive S3 |
| HU-36 | — | — | — | 9 | Drive S3 |
| HU-37 | `hu37_estado_herramienta.test.js`, `hu37_estado_herramientas.test.js` | — | — | 9 | Drive S3 |
| HU-38 | `hu38_integracion.test.js`, `hu38_proyecto_estado.test.js` | — | `HU-38_CongelarFinalizarProyecto` | 20 | Drive S4 |
| HU-39 | `hu39_desviaciones_presupuesto.test.js` | — | `HU-39_DesviacionesPresupuesto` | 11 | Drive S4 |
| HU-40 | `hu40_acta_recepcion_firma.test.js` | — | `HU-40_ActaRecepcionFirma` | 4 | pendiente |
| HU-41 | `hu41_calificacion_proveedores.test.js` | — | `HU-41_CalificacionProveedores` | 8 | pendiente |

## Notas

- **Origen de los RF de HU-31 a HU-41:** HU-31, 33, 34, 35, 36 y 37 toman el RF de la tabla «Requerimientos funcionales abordados en el Sprint» de los informes de Sprint Review 2 y 3 (Drive). HU-32, 38, 39, 40 y 41 no tienen fuente documental (no hay Review del Sprint 4): su RF es **propuesto** y debe validarlo el equipo (PO). No se crean RF nuevos: todas usan RF existentes de la línea base.
- **RF reutilizado por ampliación:** RF16 en HU-11 y HU-35 (CU-35 amplía CU-11) y RF36 en HU-08 y HU-36 (CU-36 amplía CU-08). Es intencional: la HU nueva extiende el mismo requerimiento.
- **Correcciones frente a la matriz de la Primera Entrega:** HU-08 pasa de RF11 a RF36 (solicitud de materiales); RF11 queda para HU-26 (salida efectiva). HU-28 conserva RF21; la Review del Sprint 2 la lista como RF20, a unificar.
- **Definición de RF35/RF36:** en los documentos SCOPI de Drive (Sept.) tienen otro significado; aquí rige la de la Review del Sprint 3 (RF35 solicitar herramientas, RF36 solicitar materiales).
- **HU sin archivo de prueba propio en `backend/test/` (8):** HU-01, HU-02, HU-03, HU-04, HU-18, HU-31, HU-33, HU-36. Algunas se cubren en `tests/` (e2e) o en pruebas compartidas.
- **Commits:** cuentan los commits cuyo mensaje cita la HU; no incluye los que no la mencionan.
- **UML:** «pendiente» = el diagrama aún no está en Drive.
