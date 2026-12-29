# Before the Ruin

Prototipo v0.17.0: juego incremental en primera persona, inspirado en Centroamérica, con tecnología mecánica ficticia. Extrae materiales, instala maquinaria, automatiza la producción y construye una pirámide.

## Desarrollo local

```sh
npm install
npm test
npm run build
npm run dev
```

El juego utiliza TypeScript, Three.js y Vite. Aún no hay lockfile versionado; la revisión fue ejecutada con Node v24.24.0 y npm 11.21.3. Consulta [AGENTS.md](AGENTS.md) antes de contribuir: arquitectura, invariantes, flujo de trabajo con Instant y criterios de verificación. La [revisión técnica de v0.11](docs/repository-review.md) documenta los riesgos y prioridades actuales.

## Controles

| PC | Táctil |
| --- | --- |
| WASD y ratón para moverse y mirar | Joystick y arrastrar para mirar |
| E o clic para recoger/interactuar | Botón de acción |
| 1, 2, 3 para cambiar herramienta | Barra de herramientas |
| T para abrir progreso | Botón Progreso |
| R, E, Escape al colocar | Girar, colocar, cancelar |

## Bucle de juego

Recolecta piedra en la cantera permanente y deposítala en el almacén. Recoge madera y fibras. Vende materiales en el mercado, adquiere máquinas en el menú de construcción y colócalas en terreno libre. Las máquinas procesan recursos de forma independiente. Investiga tecnologías, adquiere y envía el trineo, instala maquinaria hidráulica y coloca bloques en el monumento. Los hitos guían el progreso inicial.

El juego está en español. El objetivo de la demo es una pirámide de 500 bloques. Las partidas se guardan localmente en el navegador; no se contempla producción offline.

## Cintas continuas (v0.15.3)

1. Abre Q → Logística → Construir cinta continua.
2. Apunta a terreno libre o a la salida de la talladora, y pulsa E/clic (táctil: Seleccionar).
3. Marca uno o más puntos del recorrido en el sentido del flujo. Los giros se redondean automáticamente y el preview muestra la forma y huella reales de la cinta. No necesitas elegir piezas rectas o curvas. El último punto puede encajar en la entrada de la pulidora o en una cinta existente; también puedes dejarlo abierto.
4. Confirma los puntos marcados con **Confirmar** (Enter en PC). Verde indica ruta válida; rojo, ruta bloqueada (con motivo en el HUD). Deshacer (Retroceso en PC) retira el último punto y Cancelar no instala nada.
5. Deposita piedra en la talladora: las cintas conservan el material en tránsito y se detienen si la salida está bloqueada. Puedes prolongar extremos libres seleccionando su salida como inicio de una nueva ruta, o su entrada como destino. Puedes desmontar uno o varios tramos con X; se recupera su carga.

Los tramos se dividen en piezas de hasta un metro, incluidas las curvas subdivididas sin discontinuidades de tangente. La cama y los bordes siguen una geometría de 0,76 m de ancho; la carga avanza por longitud de arco a velocidad uniforme dentro de cada pieza y se orienta en la dirección de marcha. Cada pieza mantiene un tiempo de tránsito de un segundo (no se ha rebalanceado el caudal). Los giros en U y las rutas que se cruzan o invaden obstáculos se rechazan; separa los puntos para giros más amplios. Sandbox continúa sin coste; fuera de él, 5 monedas por pieza. El guardado conserva los formatos recto/curvo legado y por puntos; el progreso sigue siendo el parámetro de curva, por lo que no se desplaza la carga al recargar.

Verificación local v0.15.3: pruebas de producción, contrapresión, cadena talladora–pulidora girada, continuidad de tangentes y mallas, extensiones cortas, huella, cruces y saves anteriores; compilación TypeScript/Vite. No se pudo ejecutar Chromium local (falta el binario); queda pendiente la comprobación visual e interacción real en escritorio y móvil.

## Modelos de maquinaria (v0.15.4)

La talladora, pulidora, aserradero y trenzadora tienen siluetas y ensamblajes propios de madera, caliza, fibras y metal, con piezas móviles vinculadas al trabajo y las mejoras de cadencia. Los grupos visibles de material muestran una ocupación aproximada (0–3 muestras), no unidades adicionales. La entrada y salida mantienen los puertos de ±1,25 m y la altura previa de los rodillos, con detalles físicos en lugar de carteles suspendidos. Al acercarse, el HUD identifica la máquina, el lado de interacción y la cantidad exacta. El mercado, almacén y cantera ya no muestran carteles flotantes. La rueda hidráulica, transmisión y extractor conservan sus ubicaciones y reglas. Los modelos son ficticios, no reconstrucciones históricas.

Las geometrías de cada refinadora se agrupan por material y se comparten entre instancias; el estado animado es individual y no forma parte del guardado. No cambian recetas, costos ni Sandbox. La representación visual no se guarda. Pruebas locales de escala, puertos, presupuesto geométrico, ausencia de sprites, movimiento independiente y contrapresión, además de las pruebas de producción y cintas. Chromium local continúa sin binario: la interacción real en escritorio/móvil queda pendiente.

## Logística física y cuadrícula (v0.15.5)

- Cuadrícula de un metro visible durante la construcción. Las máquinas nuevas se colocan por coordenadas enteras y tienen una huella nominal de 3 × 2 m; entrada/salida lógicas a ±1,5 m, bandejas físicas a ±1,25 m y celda de transferencia a ±2 m. Las curvas siguen siendo continuas; los ajustes de puerto y los últimos tramos pueden ser fraccionarios. Los anclajes antiguos a ±1,25 m y las posiciones guardadas se mantienen.
- Los círculos dorados indican conexiones disponibles; apuntar a la bandeja física ajusta al anclaje exacto. Una cinta que atraviesa la celda de salida también puede recibir material sin encajar con un puerto. Las piezas rectas completas miden 1 m.
- Cada producto sale durante 0,38 s con una trayectoria parabólica y una representación 3D según su material. Sin cinta se acumula en la celda siguiente (hasta la capacidad de salida de la máquina); la pila muestra hasta cuatro piezas representativas, con la cantidad exacta en el HUD. Con cinta aterriza sobre el recorrido y se transporta; un receptor compatible que comparte la celda puede recibirlo sin cinta. La llegada a la entrada tiene un breve efecto visual.
- La salida total sigue siendo el único inventario de producto de la máquina hasta la entrega o recogida. Se guardan la cantidad aterrizada y el progreso de expulsión; saves anteriores inician la expulsión de sus productos ya almacenados. Al desmontar se recupera el inventario de salida incluido el material en vuelo.
- Si la entrada del receptor conectado se llena, la productora se pausa inmediatamente, incluso con trabajo en curso y espacio en su salida. Reanuda cuando vuelve a haber capacidad. Los materiales ya en tránsito pueden terminar de llegar o esperar; una salida abierta se bloquea al agotar su capacidad.
- Validación local: pruebas de ruta antigua/nueva, material en vuelo y recarga, transferencia por celda sin ajuste, conexión directa, parada y reanudación aguas arriba, representaciones 3D por tipo y modelos independientes. El navegador local no está disponible, por lo que la prueba interactiva táctil/escritorio sigue pendiente.

## Despliegue

Vercel: preset Vite, comando `npm run build`, salida `dist`. Solo se despliega la rama `main`, según `vercel.json`. No añadir GitHub Actions ni despliegues de preview automáticos.

## Limitaciones de v0.11

La energía mecánica y el transporte tienen ubicaciones y ruta predefinidas; no existe una red conectable real. La colisión general, la recuperación sostenible de todos los recursos, la validación de guardados, el balance y la experiencia táctil necesitan trabajo adicional. La meta de aproximadamente 25 000 bloques y cuatro horas no está validada.

En la revisión técnica, las pruebas unitarias existentes y la compilación fueron correctas; falta verificar una sesión completa y las interacciones en navegador. Consulta el diagnóstico enlazado arriba.

## Distribución de materiales (v0.16)

En **Construcción (Q) → Logística**, elige Unificador (3 entradas, 1 salida), Divisor (1 entrada, 3 salidas) o Clasificador (1 entrada, 3 salidas). Cada módulo ocupa 1 × 1 m y se puede colocar en terreno libre o reemplazando una cinta recta de un metro orientada en la misma dirección, sin perder su carga. Gira con R o el botón táctil: las flechas azules de entrada y doradas de salida aparecen durante la colocación de módulos y máquinas, y desaparecen al confirmar o cancelar.

Conecta los puertos con la herramienta de cinta continua, siguiendo los anclajes magnéticos. El unificador alterna las entradas; el divisor alterna las salidas conectadas con espacio; el clasificador permite seleccionar un material para cada lado al interactuar con E o Usar. Si ambos lados tienen el mismo filtro, alterna entre ellos. Los materiales sin filtro salen por delante, y un filtro bloqueado no desvía la carga a una salida incorrecta. La contrapresión se propaga hasta los productores cuando no existe una ruta elegible disponible. Los extremos de cinta abiertos conservan el comportamiento de almacenamiento previo.

Los módulos son gratuitos en Sandbox. Fuera de este modo se desbloquean con Distribución mecánica y Clasificación de materiales (costes provisionales de 12/12/20 monedas). Se guardan filtros, carga, avance y turnos de reparto, manteniendo compatibilidad con partidas anteriores. El desmontaje recupera las cargas en tránsito.


## Extractores automáticos (v0.17)

Construcción → Producción → Extractor de cantera. Colócalo en la franja libre al sur de la cantera (z=20, x=-35…-24), orientando la salida dorada hacia terreno libre. Cada extractor produce piedra en su propio buffer de 20 unidades, a 90/min de base; precio provisional 150 monedas, gratis en Sandbox. Conecta la salida a una cinta o unificador. Interactúa para recoger y mejorar velocidad/capacidad; X permite desmontar y recuperar la piedra. No consume insumos ni acredita automáticamente el inventario. El extractor hidráulico legado se conserva para partidas anteriores. Pendiente validación interactiva.

## Path tracing experimental (v0.24)

Selecciona Path tracing (experimental) en Gráficos durante la partida. La escena se captura al activar el modo; la cámara se actualiza en vivo y la acumulación se reinicia al moverse. Los cambios de geometría, vegetación y máquinas no se reflejan hasta desactivar y volver a activar el modo. Resolución inicial 35 %, dos rebotes. Si falla la inicialización o el render se vuelve a rasterización. No se guarda como calidad predeterminada. Dependencias, compilación, consumo de memoria, rendimiento y compatibilidad Safari/iPhone pendientes de validación; no se garantiza aceleración RT por hardware.

## v0.25 — Producción física

Transferencias visuales de carga personal a suelo y máquinas y viceversa; pilas de hasta 48 piezas con escala adicional según cantidad. Los efectos no alteran el inventario. Los mecanismos artesanales muestran piezas y movimiento durante el trabajo. El trineo de entrega muestra su carga; cestas y carros personales conservan su representación de inventario. Reubicar/girar desde el menú de máquina sin coste, excepto extractores y máquinas conectadas (desconectar antes). Las mejoras muestran detalles metálicos y paredes de almacén más altas. Sonido sintetizado breve al transferir o despachar, sin recursos externos. No se incluye física de cuerpos rígidos ni carga independiente de vehículos personales. Compilación, pruebas y validación móvil pendientes. Path tracing permanece experimental sin cambios.

## v0.26 — Renderizado en tiempo real

Baja: raster sin postprocesado. Media: SMAA y corrección cromática/nitidez. Alta: añade GTAO y haces artísticos. Ultra: añade SSR selectivo (superficies estándar con rugosidad inferior a .4 presentes al configurar), bloom y niebla local. Resolución del compositor adaptativa 65–100%. Terreno con albedo triplanar y manchas procedurales; normales UV existentes. Vegetación con dispersión aproximada y viento; agua con reflexión planar existente y espuma procedural. No se implementa POM, LUT 3D, cáusticas físicas ni god rays con oclusión real; son aproximaciones o pendientes. No se modificó path tracing. Compilación y shaders en navegador pendientes de verificar; no hay capturas ni mediciones reales.
