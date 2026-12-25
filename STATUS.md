# Estado de Prime

Última actualización: 25 de diciembre de 2026, Claude Code.

**Fase 1 implementada.** Falta la revisión de Codex y la comprobación en un iPhone físico. La fase 2 no se ha empezado.

## Hecho

- Proyecto base: React 19, TypeScript estricto, Vite 8, Tailwind 4, Dexie, PWA. Sin credenciales.
- Navegación de cinco pestañas (barra inferior en móvil, lateral en escritorio), color en Settings y estado informativo en Food, Progress y Goals.
- Home: semana de lunes a domingo, entrenamiento del día, fechas asignadas, próximos días, última sesión y vuelta a la sesión abierta.
- Gym: rutinas, planes de cualquier longitud, ejercicios de tres tipos con GIF opcional, sesión en curso, resumen e historial.
- Muestra opcional en español: 16 ejercicios, 3 rutinas y 1 plan. No crea historial y se puede retirar.

## Decisiones que conviene conocer

| Tema | Decisión |
| --- | --- |
| Números escritos en la rutina | Valen para el próximo entrenamiento. Al finalizar una sesión posterior de ese ejercicio, manda lo que se hizo. |
| Descansos del plan | Cada descanso ocupa un día de calendario. Una rutina espera hasta completarse aunque se salten días. |
| Repetir una serie | Con precedente, un toque en el check. Sin precedente la serie queda vacía y aparece un botón para repetir la anterior. |
| Mismo ejercicio dos veces | No se permite dentro de una rutina o sesión: las sugerencias por posición serían ambiguas. |
| Cambiar un ejercicio en la sesión | Si ya tenía series hechas, se conservan y el nuevo entra detrás con una serie. |
| Tipo de ejercicio | Queda fijo cuando hay series registradas. |
| Finalizar sin series marcadas | No se guarda. Se ofrece seguir o descartar. |
| Historial | Se puede borrar una sesión, con confirmación. No se puede editar. |
| Volumen en el resumen | No aparece. Falta decidir cómo cuenta el lastre (fase 4). |

Versiones retenidas: TypeScript 6.0 (typescript-eslint aún no admite la 7) y React Router 7 (la 8 exige Node 22.22).

## Pruebas ejecutadas

25 de diciembre de 2026, Windows 11, Node 22.17:

| Comprobación | Resultado |
| --- | --- |
| Tipos y lint | Sin errores |
| Vitest | 72 de 72 |
| Playwright sobre producción | 52 de 52 |
| Compilación | Correcta, 835 KiB para uso sin conexión |
| `npm ci`, tipos, lint, Vitest y compilación en una carpeta limpia | Correcto |

Playwright cubre Chromium y WebKit a 390 px, y Chromium a 1280 px: los criterios de aceptación de la fase 1, el entrenamiento completo sin conexión con recarga, la actualización de la PWA durante una sesión, el contraste de los cinco colores y WCAG A y AA con axe.

`npm ci` muestra avisos `EBADENGINE` con Node 22.17 por dos dependencias de ESLint que piden 22.18. No afectan al funcionamiento.

## No comprobado

- **iPhone físico**: instalación, uso sin conexión, teclado, área segura, vuelta del bloqueo y arrastre con el dedo. WebKit en Windows se parece a Safari, pero no lo sustituye.
- Lector de pantalla real.
- Rendimiento con años de historial.

## Pendiente

- **No hay copia de seguridad** (fase 3). No conviene usar Prime como único registro. En iOS, Safari puede borrar los datos de un sitio sin instalar tras siete días sin usarlo.
- Instalarla en el iPhone exige HTTPS, es decir, publicar la app o preparar un certificado local. Decide Alejo.
- Los ejercicios de muestra no llevan GIF: no hay ninguno autorizado.

## Revisión

Sin hallazgos registrados.

## Próximo paso

Revisión de Codex sobre la fase 1. Después, con el visto bueno de Alejo, fase 2.
