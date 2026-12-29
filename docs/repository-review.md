# Revisión técnica — v0.11

Base revisada: `main` en `4a1e50e60c41f1744f84103ed94b0b57d76a39b4`. La rama anterior `feature/workshop-quarry` ya está integrada. Este documento es una fotografía de la base, no una lista de cambios ya implementados ni una reescritura obligatoria. Las prácticas permanentes están en [AGENTS.md](../AGENTS.md).

## Estado de la base

- Stack apropiado para el prototipo: TypeScript estricto, Three.js y Vite, sin dependencia de backend. Simulación inicial de economía, investigación, talleres y automatización separada en clases.
- Catálogos físicos de cinco especialidades; talladora, pulidora, aserradero y trenzadora operan como instancias independientes. Cantera permanente, inventario compartido, bancos reubicables, sesión local y demo de 500 bloques.
- Los modelos mecánicos hidráulicos y el trineo todavía tienen ubicaciones y recorrido predefinidos; no existe una red mecánica conectable real. La UI está en español; no hay selector de idiomas. No hay colisión general de jugador.
- La pirámide y el entorno usan instancing para elementos repetidos. Es una buena base para aumentar escala sin crear un objeto Three.js por bloque.
- El índice del proyecto es compacto en número de módulos, pero `src/main.ts` contiene aproximadamente 34.8 kB de los 50.6 kB de código/estilos en `src/` (69 %); solamente 117 líneas físicas, por estar comprimido a mano. Esto dificulta las revisiones y que un modelo pequeño/rápido aplique cambios localizados.

## Hallazgos y prioridades

Prioridades de desarrollo (no equivalen a severidad de seguridad): **P0** antes de ampliar mucho el juego, **P1** próximos sistemas, **P2** calidad y escalabilidad. Los hallazgos se basan en lectura estática de los archivos señalados, excepto las verificaciones de comandos y las pruebas puntuales indicadas al final.

| Prioridad | Hallazgo y evidencia | Dirección propuesta |
| --- | --- | --- |
| P0 | `src/main.ts`: escena, controles, `gather`, `validSite`, `refresh`, `production`, transporte y guardado comparten variables y callbacks. Identificar dependencias cuesta más que modificar la regla. | Extraer responsabilidades conforme se toquen; estado serializable y comandos como frontera, separar simulación de render. No reescritura masiva. |
| P0 | `src/main.ts`, `restoreGame` / `resource`: JSON sin validación completa, mutaciones/restauración de mallas en medio de la lectura, IDs de nodos basados en orden de creación, y estado de máquinas sin ID de instancia. Si falla una restauración tarde, puede quedar parcialmente aplicada. Cambiar el mapa puede invalidar saves de madera/fibra. | Validador, migrador y restauración atómica; IDs estables por tipo/entidad o coordenada/semilla; fixtures de v0.10/v0.11. No cambiar la generación antes de resolver identidad/migración. |
| P0 | `src/main.ts`, `dispatch` / `updateSled` / `restoreGame`: al recargar se suma `d.cargo` directamente a `delivered`, sin conservar avance. Un reload acelera artificialmente el transporte. | Persistir viaje y mercancía, respetar avance pendiente, conservar carga exacta. |
| P0 | `src/main.ts`, `gather`: piedra se renueva, madera/fibra son finitas y se eliminan. Vender o consumir toda la madera/fibra antes de completar investigación puede impedir nuevas máquinas (riesgo de bloqueo permanente). | Ruta renovable/recuperable de recursos esenciales; prueba de alcanzabilidad desde cero y después de errores del jugador. |
| P0 | `tests/workshop.test.ts`: único archivo de pruebas revisado; el script empaqueta directamente ese archivo. No cubre el juego completo, ni transporte, energía, restauración real, colisiones, input o DOM. `tsconfig.json` solo incluye `src`. | Mantener test rápido; ampliar runner para ejecutar todos los tests, tipado de pruebas y suites de economía, investigación, simulación, colocación, guardado/carga y E2E local. |
| P1 | `src/main.ts`, `renderer.setAnimationLoop` y `updateSled`: el tiempo del dominio se recorta a 0.05 s por frame, pero el trineo usa reloj de pared. Menos de 20 FPS ralentiza producción respecto al reloj; comportamientos de menú/pestaña pueden divergir. | Separar tick determinista del render, unidades explícitas, pruebas con FPS y pausas distintas, política de fondo. |
| P1 | `src/workshop.ts`, `buy` / `start` / `tick`: no valida pertenencia de la instancia, coordenadas, tiempo ni huellas en dominio; catálogo usa índices de recetas. `src/main.ts`, `validSite`, usa distancias y rectángulos manuales; alta dispersión de requisitos entre menús y callbacks. | IDs estables de receta/instancia, comando transaccional con validación única, huellas rotadas y ocupación persistente. Reglas de dominio defensivas, casos inválidos en tests. |
| P1 | `src/automation.ts`, `connected`: potencia global 12 si hay rueda y transmisión; extractor demanda 8, pero conexiones no son entidades de lugar ni rutas. `src/main.ts`, `production` y toggles: solo un auxiliar simultáneo; transporte e instalaciones fijos. | Red sencilla de conexiones y capacidad, transporte enlazado a origen/destino y expansión mediante varias instancias. No introducir simulación física compleja innecesaria. |
| P1 | `src/main.ts`, `updateObjective`: uno de los hitos de extracción usa inventario/monedas intercambiables; cantidades consumibles no reflejan necesariamente un logro realizado. Algunos mensajes dependen de interacción poco evidente. | Hitos por eventos persistentes, motivos de bloqueo, tutorial probando partida nueva completa. |
| P1 | `src/main.ts`, `renderStation` / `gather` / `restoreGame`: varios `scene.remove` solo eliminan el grupo o liberan geometría raíz. Los hijos, sprites y texturas propios pueden seguir ocupando memoria tras reubicar o talar. `refresh` sustituye el contenido del menú entero. | Gestión explícita de recursos compartidos/propios, renderer por entidad; actualizar UI por estado y conservar foco/scroll. Medir en escena real. |
| P2 | `src/style.css` / `src/main.ts`: controles con pointer lock y táctiles, pero modos de interacción y prioridades repartidos; CSS muy comprimido y HUD/menú con posiciones fijas. No hay prueba visual actual de retrato/paisaje, touch-scroll o foco. | Adaptador de input, layout escalable, smoke tests de interacción y capturas en tamaños reales. Tratar como riesgos visuales no verificados, no como fallos demostrados. |
| P2 | `package.json` no tiene lockfile versionado en la base consultada; dependencias con rangos. README anterior decía v0.8 y controles/validación obsoletos. | Versionar lockfile y runtime compatible en un PR específico; usar instalación reproducible. Mantener README y AGENTS.md actuales. |
| P2 | `src/monument.ts`: forma y conteo fijados al prototipo. Build emite warning de chunk JS >500 kB. | Separar configuración de fases/volumen, mantener instancing, perfilado de 500/25 000 bloques y métricas GPU/CPU; dividir bundle solo si aporta valor medible. |

## Viabilidad de la duración objetivo

En v0.11 los parámetros son de demo y no validan una partida de cuatro horas:

| Etapa | Capacidad teórica actual |
| --- | ---: |
| Extractor (3 piedras cada 2 s) | 90 piedras/min |
| Trineo (12 piedras cada 8 s sin retrasos) | 90 piedras/min |
| Colocación automática (4 bloques cada 2 s) | 120 bloques/min |

Para 25 000 bloques en 240 min se necesita una media de ~104.2 bloques/min desde el comienzo. Una capacidad constante de 90/min tarda ~278 minutos (4 h 38 min) para esa cantidad; ni siquiera considera la fase manual y desbloqueos. No es un límite inferior del juego completo (existen acciones manuales adicionales), sino una ilustración del cuello de botella de la cadena automática actual. Los auxiliares exclusivos también limitan el flujo simultáneo.

No trasladar estos números sin más al juego completo. Primero crear una configuración de demo y otra de objetivo completo; medir una curva de progresión que alcance rutas y equipos paralelos, incluir tiempos reales de extracción/refinado/construcción, y probar sesiones desde una partida nueva. El objetivo es aliviar trabajo repetitivo con cada mejora, no garantizar cuatro horas exactas.

## Sugerencia de siguientes entregas (sin implementar aquí)

1. **Base verificable:** formato localizado y runner de pruebas completo, lockfile/runtime compatibles. Tests de caracterización de economía/investigación/producción. Extraer estado de persistencia y validarlo con fixtures, sin modificar balance ni UI.
2. **Cantera y taller:** IDs de instancia y ocupación de terreno; reglas compartidas de interacción, colocación, reubicación. Recuperación sostenible de madera/fibra. Test de primera compra y camino sin bloqueos.
3. **Producción:** catálogo común y recetas por ID; conexión física, colas y estados de máquinas, cambio de herramienta y operación independiente. No cambiar todo a la vez.
4. **Logística y energía:** transportar de una entidad a otra, estado de viaje guardable, módulos energéticos libremente colocables con capacidad y conexiones; automatización concurrente.
5. **Balance y final:** curva de desbloqueos y tiempos, capacidad escalable, pirámide parametrizable y un recorrido completo verificable.
6. **Calidad:** arte, haptics/FX, accesibilidad de controles PC/touch, perfilado y prueba real de sesión extensa.

Cada entrega debe tener criterios de aceptación observables y dejar el juego jugable. El procedimiento y las invariantes están en [AGENTS.md](../AGENTS.md).

## Evidencia de verificación

Se recuperaron los archivos de código, pruebas y configuración de la revisión indicada y se compararon sus blobs con la base local. No se ejecutó en GitHub Actions ni se desplegó.

- Node v24.24.0, npm 11.21.3; Three.js 0.180.0, TypeScript 5.9.3, Vite 7.3.8 y esbuild 0.28.2 en el entorno local (sin lockfile remoto; no se afirma una instalación reproducible).
- `npm test`: correcto. El test existente verifica compra, dos trabajos simultáneos, serialización de instancias y desbloqueo de pulidora.
- `npm run build`: correcto; TypeScript y Vite completaron. Bundle JS ~530.74 kB, ~138.54 kB gzip; Vite advierte sobre el tamaño de chunk.
- Prueba puntual de dominio (script temporal, no parte de la suite): `Workshop.start` aceptó una talladora que no pertenecía a `installed` y consumió 2 piedras; `tick(-1)` aumentó el tiempo de un trabajo de 2 a 3 s. Ambos casos confirman que la validación debe vivir en el dominio y cubrirse con regresiones.
- Verificación visual, física, touch y balance de sesión completa: no ejecutadas. Se comprobó que no estaba disponible el binario Chromium funcional en este entorno; las observaciones de UI de esta revisión son estáticas. No se afirma que el juego funcione de extremo a extremo en navegador.
- Solo se documenta la revisión. No se corrigieron todavía los hallazgos de gameplay, guardado o arquitectura.
