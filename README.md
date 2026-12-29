# Before the Ruin

Prototipo v0.11: juego incremental en primera persona, inspirado en Centroamérica, con tecnología mecánica ficticia. Extrae materiales, instala maquinaria, automatiza la producción y construye una pirámide.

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

Recolecta piedra en la cantera permanente y deposítala en el almacén. Recoge madera y fibras. Vende materiales en el mercado, adquiere máquinas en bancos especializados y colócalas en terreno libre. Las máquinas procesan recursos de forma independiente. Investiga tecnologías, adquiere y envía el trineo, instala maquinaria hidráulica y coloca bloques en el monumento. Los hitos guían el progreso inicial.

El juego está en español. El objetivo de la demo es una pirámide de 500 bloques. Las partidas se guardan localmente en el navegador; no se contempla producción offline.

## Despliegue

Vercel: preset Vite, comando `npm run build`, salida `dist`. Solo se despliega la rama `main`, según `vercel.json`. No añadir GitHub Actions ni despliegues de preview automáticos.

## Limitaciones de v0.11

La energía mecánica y el transporte tienen ubicaciones y ruta predefinidas; no existe una red conectable real. La colisión general, la recuperación sostenible de todos los recursos, la validación de guardados, el balance y la experiencia táctil necesitan trabajo adicional. La meta de aproximadamente 25 000 bloques y cuatro horas no está validada.

En la revisión técnica, las pruebas unitarias existentes y la compilación fueron correctas; falta verificar una sesión completa y las interacciones en navegador. Consulta el diagnóstico enlazado arriba.
