# Documentación de LiftSafe

Índice de toda la documentación del proyecto (ADSO 228118 · ficha 3228973A).

## Entregables (Word) — [`entregables/`](entregables/)

| Documento | Qué contiene |
|---|---|
| [LiftSafe_Arquitectura_JSON_y_Pruebas.docx](entregables/LiftSafe_Arquitectura_JSON_y_Pruebas.docx) | Arquitectura del sistema, recorrido del JSON por cada carpeta del código y estrategia de pruebas con resultados (T6) |
| [Checklist_Verificacion_LiftSafe.docx](entregables/Checklist_Verificacion_LiftSafe.docx) | Lista de verificación del sistema |
| [CRUD_Verificacion_Modulos.docx](entregables/CRUD_Verificacion_Modulos.docx) | Verificación del CRUD de cada módulo |
| [Matriz_20_casos_de_prueba.docx](entregables/Matriz_20_casos_de_prueba.docx) | 20 casos de prueba positivos y negativos con datos, pasos y resultado esperado |
| [LiftSafe_Guia_de_flujo.docx](entregables/LiftSafe_Guia_de_flujo.docx) | Guía del flujo de uso de la aplicación |

## Matriz de casos de prueba

[matriz-20-casos-de-prueba.md](matriz-20-casos-de-prueba.md): 20 casos (10 positivos y 10 negativos) con datos, pasos y resultado esperado. También en Word: [entregables/Matriz_20_casos_de_prueba.docx](entregables/Matriz_20_casos_de_prueba.docx).

## Diagramas — [`diagramas/`](diagramas/)

| Diagrama | Archivo |
|---|---|
| Arquitectura del sistema | [01-arquitectura.png](diagramas/01-arquitectura.png) |
| Viaje del JSON al crear una solicitud (10 pasos) | [02-viaje-del-json.png](diagramas/02-viaje-del-json.png) |
| Qué parte del sistema cubre cada tipo de prueba | [03-cobertura-de-pruebas.png](diagramas/03-cobertura-de-pruebas.png) |
| Arquitectura (versión Mermaid de `t6/03-arquitectura.md`) | [04-arquitectura-mermaid-vista-general.png](diagramas/04-arquitectura-mermaid-vista-general.png) |
| Despliegue con Docker | [05-despliegue-docker.png](diagramas/05-despliegue-docker.png) |

Los SVG editables y el script que los genera están en [`diagramas/fuentes/`](diagramas/fuentes/)
(`python generar_diagramas.py`, luego `rsvg-convert -z 2 archivo.svg -o archivo.png`).

## Cierre T6 — [`t6/`](t6/README.md)

Visión de cierre, sprints y retrospectivas, arquitectura, plan y matriz de pruebas, registro de
defectos, reporte de ejecución con evidencias, reflexión de los 4 backends, deuda técnica y texto
de los issues de GitHub.

## Semanas de T6

| Semana | Tema | Documento |
|---|---|---|
| 4 | API Express + TypeScript con validación, errores y logging | [guia-semana-04.md](guia-semana-04.md) · [api-semana04/](../api-semana04/README.md) |
| 5 | API con PostgreSQL y Prisma | [pr-semana-05.md](pr-semana-05.md) · [api-semana05/](../api-semana05/README.md) |
| 6 | Base de pruebas en Docker y pruebas de integración | [README principal](../README.md#pruebas-de-integración-con-la-bd-real-semana-6) |
| 7 | Pruebas E2E con Playwright | [semana-07/](semana-07/README.md) |

Roles de cada integrante por semana: [matriz-rotacion.md](matriz-rotacion.md).
