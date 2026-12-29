# Before the Ruin — instrucciones de desarrollo

Este archivo guía cualquier cambio en el repositorio. El objetivo es que el proyecto pueda evolucionar con el modelo **Instant**, mediante tareas pequeñas, verificables y con contexto local suficiente. No es un mandato para reescribir todo lo existente.

## 1. Dirección del juego

- Juego original incremental en primera persona, con Three.js, inspirado visualmente en Mesoamérica y Centroamérica. La maquinaria es una ficción mecánica del juego: no presentarla como tecnología maya históricamente demostrada.
- La satisfacción viene de convertir trabajo manual en una cadena de producción automatizada, no de repetir clics indefinidamente.
- Una única pirámide como objetivo. La demo de v0.11 tiene 500 bloques; el objetivo de diseño del juego completo es aproximadamente 25 000 bloques en unas cuatro horas (pendiente de balance y validación).
- Bucle: **extraer → almacenar → vender/refinar → invertir → transportar → construir → automatizar**.
- Los bancos son puntos físicos de compra especializados (piedra, madera, fibras, transporte y mecánica). Compran/desbloquean máquinas; las máquinas operan por separado. No volver a introducir un menú global que venda o fabrique remotamente.
- El menú global muestra inventario, tecnología, progreso y guardado. Mantener por ahora los flujos existentes de transporte y colocación de bloques hasta sustituirlos explícitamente.
- Cantera permanente, extracción sostenible; el jugador decide dónde instalar/reubicar equipos dentro de zonas válidas. No bloquear la progresión si vende o consume recursos.
- El español es el idioma inicial. Conservar nombres internos estables en inglés; las cadenas visibles y las instrucciones al jugador van en español.
- PC (teclado y ratón) y táctil son plataformas de primera clase. Estética estilizada atractiva, paleta cálida de caliza, tierra y madera, sin copiar modelos, mapas ni interfaces de otros juegos.

## 2. Cómo trabajar con Instant

1. Leer este archivo, `README.md` y únicamente los módulos/pruebas relevantes. Verificar la rama y el commit reales antes de editar; no asumir que una propuesta anterior ya está implementada.
2. Definir una sola historia o problema por cambio: objetivo, estado que se modifica, 2–5 criterios de aceptación, archivos implicados y prueba concreta. Si la historia es grande, dividirla en incrementos jugables.
3. Priorizar cambios localizados. Antes de ampliar un módulo monolítico, extraer la responsabilidad concreta sin cambiar su comportamiento y añadir una prueba de regresión. No hacer una refactorización global, añadir dependencias o migrar el stack por conveniencia.
4. Implementar una sección completa pequeña (datos/reglas + conexión al runtime/UI + prueba). Ningún botón o modelo presentado como terminado puede ser decorativo si promete una acción.
5. Ejecutar las comprobaciones de la sección 9. Revisar el diff, incluyendo casos negativos, guardado y controles. Registrar lo realmente verificado y las limitaciones.
6. Subir a una rama dedicada desde `main` y abrir un PR enfocado. No fusionar a `main` ni desplegar sin solicitud del usuario. No añadir GitHub Actions, workflows de CI, ni previews automáticas; Vercel despliega únicamente `main`.
7. Usar el modelo actual/Instant, sin escalar a un modelo más complejo ni delegar tareas sin petición expresa del usuario. No inventar resultados de compilación, pruebas, capturas, merges o despliegues.
8. Si un dato de diseño no está fijado, elegir el valor provisional más simple y explicarlo. Consultar solo cuando la decisión cambie de forma importante el bucle, las partidas existentes o el alcance.

El historial y las decisiones de una fase deben quedar en código, pruebas y documentos del repo, no depender de una conversación larga. Mantener el PR suficientemente pequeño para que otro turno pueda revisarlo sin reconstruir el contexto.

## 3. Stack y mapa actual (v0.11)

TypeScript estricto, Three.js, Vite, HTML/CSS, localStorage. Sin backend, motor físico ni framework de UI adicional en el alcance de la demo.

| Archivo | Responsabilidad actual |
| --- | --- |
| `src/main.ts` | Inicialización, escena, recursos, bancos, colocación, HUD, controles, transporte y persistencia; monolito pendiente de separación gradual. |
| `src/economy.ts` | Materiales, precios, recetas, inventario, monedas, herramientas; contiene refinado legado para saves anteriores. |
| `src/workshop.ts` | Catálogo de refinadoras, compras y trabajos independientes. |
| `src/research.ts` | Árbol de tecnologías y requisitos. |
| `src/automation.ts` | Potencia, construcción y extracción mecánica inicial. |
| `src/monument.ts` | Geometría instanciada y conteo del monumento. |
| `src/art.ts` | Generación visual procedural y entorno. |
| `src/style.css` | HUD, menús y controles adaptativos. |
| `tests/workshop.test.ts` | Pruebas actuales de compra, procesamiento y restauración de máquinas. |

Consultar [la revisión técnica](docs/repository-review.md) para el diagnóstico de la base y sus prioridades. Las rutas de la arquitectura objetivo de la sección siguiente son sugerencias, **no archivos existentes**.

## 4. Arquitectura evolutiva

Separar por responsabilidad, no por número arbitrario de archivos. Preferir módulos pequeños que se puedan entender y probar en aislamiento. Usar los nombres actuales si siguen siendo claros; introducir directorios al crecer.

| Capa objetivo | Responsabilidad |
| --- | --- |
| Datos y configuración (`src/data/` o módulos actuales) | Catálogos, recetas, precios, recursos, tiempos, huellas, tecnologías, hitos y configuración de demo/juego completo. Una fuente de verdad. |
| Dominio (`src/game/` o clases actuales) | Estado serializable, comandos, invariantes, producción, economía, extracción, transporte, energía y construcción; sin Three.js, DOM, localStorage ni reloj real. |
| Runtime (`src/runtime/`) | Orquestar entrada, avance del tiempo, eventos, persistencia y ciclo de vida. Adaptar el dominio al navegador. |
| Mundo (`src/world/`) | Mallas, materiales, terreno, selección visual, animaciones, partículas y representación de entidades. Sin mutar economía ni decidir reglas. |
| UI (`src/ui/`) | HUD, menús de banco/máquina, traducciones, mensajes, tutorial y controles, consumiendo estado/eventos y enviando comandos. |

- `main.ts` debe terminar como punto de composición, no como lugar para nuevas reglas. Extraer primero la responsabilidad tocada (por ejemplo, serialización, interacción o colocación). Mantener una API estrecha entre módulos y evitar dependencias circulares o un bus genérico innecesario.
- Una fuente de verdad para cada dato de juego. Ninguna malla, etiqueta DOM ni animación es el estado de referencia de inventario, energía o progreso.
- Usar identificadores de definición estables (p. ej. `cutter`, `stone`) y, para cada entidad física, un ID de instancia persistente. No basar la identidad guardada en el orden de generación, el índice de un array o UUID de Three.js. Configurar generación determinista con semilla y migrar IDs antiguos.
- Validar acciones en el dominio: una UI deshabilitada no basta. Reutilizar la misma regla en precio, requisitos, capacidad, proximidad y confirmación.
- Preferir funciones simples, tipos específicos, resultados de comando claros (éxito o motivo de bloqueo). Evitar `any`, aserciones `!` sobre datos externos, constantes duplicadas, números mágicos, abstracciones prematuras y lógica copiada entre UI y simulación.
- Formatear código nuevo y los bloques que se extraigan; no minificar a mano. Separar un reformateo masivo de un cambio de comportamiento. Mantener comentarios sobre decisiones/invariantes, no sobre obviedades.

## 5. Reglas de simulación y economía

- Cantidades y costos: enteros finitos no negativos; duraciones, posiciones y potencia: números finitos con unidades explícitas (segundos, unidades de material, unidades por minuto). No crear recursos de un resultado inválido.
- Cobrar/consumir exactamente una vez, después de validar **todas** las condiciones. Una compra, colocación, venta, investigación o trabajo rechazado debe dejar el estado intacto. Cancelar un preview no cobra; reubicar no duplica entidades.
- Procesar en instancias compradas e instaladas, con entrada, tiempo, salida y estado; cada máquina puede producir de forma independiente. Una receta no es una máquina. No introducir bypass de compra/refinado desde el menú global.
- Extraer, transportar y construir como etapas distintas. La carga en tránsito no es inventario libre ni material entregado. Consumir solo los bloques colocados y no contar dos veces ningún envío.
- La potencia debe tener producción, conexiones, capacidad y demanda explícitas; la máquina se detiene por falta de energía, insumos, ruta o espacio. Mostrar motivo. Conservar simultaneidad real y evitar que un nuevo equipo inutilice silenciosamente otros.
- Desacoplar tiempo de juego y render. Toda actualización de dominio recibe `dtSeconds` finito, no negativo; usar paso fijo o acumulador acotado, probado a distintos FPS. Decidir y documentar el comportamiento con pestaña oculta/pausa; no habilitar producción offline sin diseñarla y pedir aprobación. Mantener mientras tanto el comportamiento de menús existente.
- Antes de rebalancear, medir la cadena (unidades/min, costos, desbloqueos, cuellos de botella, tiempo manual y automático). No cambiar a 25 000 bloques únicamente aumentando la constante de la demo. Crear configuración y simulación de balance determinista, comprobar que hay una ruta alcanzable desde recursos cero y que no se agota permanentemente ningún recurso obligatorio.
- Los hitos deben guiar acciones reales y verificables; basarlos en eventos/contadores persistentes cuando acumular un recurso y gastarlo pueda ocultar el progreso. Mantenerlos monotónicos y no impedir una ruta alternativa válida.

## 6. Guardado y compatibilidad

El formato actual usa `before-the-ruin-v1`, `version:1` y `quarryVersion:2`. Conservar el acceso de jugadores actuales.

- Guardar datos del dominio, posiciones/IDs, desbloqueos, trabajos en curso, carga y avance del transporte, contadores y configuración; nunca mallas ni referencias DOM.
- Extraer un módulo de persistencia con esquema versionado y validación de entradas desde `unknown`. Migrar explícitamente los saves viejos; validar enumeraciones, límites, IDs, coordenadas y números antes de mutar el juego. Una restauración inválida no debe aplicar cambios parciales o sobrescribir el último save válido.
- La restauración reconstruye representaciones sin volver a cobrar ni producir. Reanudar trabajos/envíos desde su estado (documentar y migrar el comportamiento legado de cargo); no premiar el reload. No dar por implementada una migración por cambiar el número de versión.
- Mantener guardado local, autoguardado razonable y feedback del guardado manual. Probar partida nueva, antigua, actual, malformada y con máquinas/transportes activos, además de localStorage indisponible.
- Una modificación de esquema, balance que invalide la progresión o borrado de datos requiere una decisión explícita y pruebas. No borrar partidas como arreglo.

## 7. Interacción, mundo y calidad visual

- Conservar teclado WASD, ratón, E/clic, 1–3, T, R y Escape (modo construcción); equivalentes táctiles con joystick, arrastre, botón de acción, girar, confirmar y cancelar. Ambas entradas invocan la misma acción. Haptics/audio opcionales con detección de soporte y feedback visual incluso sin ellos.
- Definir modos de entrada coherentes (inicio, juego, menú, colocación); limpiar teclas/gestos al abrir/cerrar, perder foco o cancelar; no mover o picar detrás de un menú. La sugerencia de interacción debe coincidir con el objetivo real y respetar alcance/obstáculos. Manejar fallos de pointer lock.
- Toda construcción nueva necesita preview válido/inválido, rotación en pasos claros, límites y huella de colisión, cancelación sin cobro, confirmación única y persistencia. Separar validación pura de la malla del preview. Cerciorarse de que el equipamiento posterior no invada estructuras anteriores.
- Catálogos independientes por banco físico, UI de máquina con receta, costo/insumos, salida, progreso y razón de bloqueo. Evitar menús globales que salten la logística. Guiar con hitos, señalización y mensajes accionables.
- CSS responsivo: zonas táctiles idealmente de 44 px o más, safe areas, menús desplazables, texto visible en retrato y paisaje, foco/estados de botones y contraste. Desactivar selección/zoom accidental en área de juego, no impedir scroll del menú. No usar solo color para informar error/éxito.
- Recursos visualmente diferenciados, especialmente caliza de tono neutro/cálido; picado con impacto, partículas y cantidad obtenida; árboles con copa unida al tronco y caída coherente. Modelos simples pero reconocibles, de escala consistente y con detalles funcionales.
- Reutilizar geometrías/materiales y usar `InstancedMesh` para bloques de pirámide y elementos repetidos cuando convenga. Eliminar y liberar recursos de GPU/etiquetas/texturas/listeners al retirar objetos; distinguir recursos compartidos de los propios. Acotar partículas, sombras, pixel ratio y postprocesado.
- Evitar consultas/raycast, asignaciones de vectores, búsqueda de mallas y reconstrucción de DOM innecesarias por frame. Mantener indicadores actualizados por eventos o a frecuencia limitada. Medir antes de microoptimizar. Meta orientativa: 60 FPS escritorio y al menos 30 FPS móvil razonable, con carga representativa; no afirmar cifras sin medición.

## 8. Orden de trabajo recomendado

Ver [revisión técnica](docs/repository-review.md) para riesgos y evidencia de la v0.11.

1. Base verificable: dependencias reproducibles, formato localizado, prueba de reglas por dominio, extracción del estado/guardado/tiempo; preservar v0.11 jugable.
2. Cantera y construcción: interacción única, huellas, IDs, obtención sostenible de madera/fibra, reubicación y recuperación sin bloqueo.
3. Producción: refinar/automatizar máquinas individuales, entradas/salidas y colas según necesidad.
4. Transporte y energía: entidades/recorridos persistentes, conexiones y capacidad; reemplazar instalaciones fijas por sistemas que el jugador organiza.
5. Pirámide y progresión: configuración de demo y objetivo completo, datos de balance, hitos y ruta de inicio a final.
6. Polido: modelos, FX, legibilidad, controles, perfilado de escenas y pruebas de sesión completa.

No implementar toda la lista en un solo PR. Cada paso mantiene la versión jugable y se puede subdividir; las prioridades pueden cambiar con feedback del usuario.

## 9. Verificación y Definition of Done

Arranque local (emplear Node compatible con Vite y registrar versión real; al incorporar lockfile, fijar runtime y usar `npm ci`):
```sh
npm install
npm test
npm run build
npm run dev
```

- `npm test` debe cubrir todos los tests añadidos, no solamente el último. Usar pruebas rápidas y deterministas, sin WebGL cuando se prueban reglas. Nueva mecánica: éxito, rechazo sin pérdida de recursos, repetición, límites y guardado si corresponde.
- `npm run build` incluye TypeScript y Vite. No ignorar errores mediante `any`, `@ts-ignore`, desactivación de strict o saltando la prueba. Distinguir warning de error.
- Para cambios de juego/UI, verificar también en navegador real o un E2E local: partida nueva sin errores de consola, recolección/depósito/venta, compra y colocación (válida, inválida, cancelación), uso de dos máquinas, progresión y guardado/carga. Añadir el caso concreto de la tarea. Probar escritorio y touch (retrato/paisaje), incluyendo scroll y pérdida de foco; validar orientación y controles reales cuando sea posible.
- Para cambios de render/arte: capturas de la escena antes/después desde puntos comparables; comprobar visibilidad, escala, iluminación y fluidez. Para cambios de balance, simular caudales y verificar una ruta de progresión. Para persistencia, usar fixtures y comparar estados antes/después.
- Si faltan navegador, dispositivo, dependencias o permisos, informar exactamente qué quedó sin verificar; no sustituir una prueba visual real con una captura inventada. No gastar cuota de GitHub Actions para suplir el entorno.
- Revisar diff y que README/documentos afectados sigan vigentes. Versionar cambios de gameplay conscientemente; no subir `dist/`, `node_modules/`, credenciales ni partidas personales. No tocar configuración de Vercel salvo solicitud.
- En el PR/respuesta: qué cambió, cómo probarlo, comandos/resultados, limitaciones/decisiones y enlace real al PR/commit. Solo marcar completados criterios verificados.
