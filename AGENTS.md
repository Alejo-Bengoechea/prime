# Instrucciones para agentes

Válidas para Codex y Claude Code. `CLAUDE.md` importa este archivo: las reglas comunes se cambian solo aquí.

## Qué manda

1. **`PRIME.md`** es la fuente de requisitos. Léelo entero antes de tocar código. No lo modifiques salvo que Alejo lo pida, y no copies su contenido en otros archivos.
2. **`STATUS.md`** dice en qué punto está el proyecto, qué se ha probado y qué sigue.
3. Este archivo recoge cómo se trabaja aquí. Si contradice a `PRIME.md`, gana `PRIME.md`; avísalo.

## Coordinación

- Un solo agente modifica archivos a la vez. Antes de empezar, mira `git status` y `STATUS.md`. Si hay cambios sin confirmar que no son tuyos, pregunta antes de tocarlos.
- Reparto habitual: Claude Code implementa; Codex revisa y reproduce defectos. Quien revisa no corrige sobre la marcha salvo que Alejo se lo pida: anota cada hallazgo en `STATUS.md`, en "Revisión", con pasos para reproducirlo, resultado esperado y resultado obtenido.
- Quien corrige un defecto añade antes una prueba que falle por él.
- Trabaja solo en la fase que indique Alejo. Si algo pide otra fase, déjalo en "Pendiente".
- Al terminar, actualiza `STATUS.md`: qué ha cambiado, qué pruebas se han ejecutado con su resultado real, qué no se ha podido comprobar y el próximo paso.
- Todo en local. Ni remotos, ni publicación, ni servicios externos hasta que Alejo lo pida.

## Comandos

`npm run check` ejecuta tipos, lint, pruebas, compilación y Playwright. Tiene que pasar antes de dar algo por terminado. El resto está en `README.md`.

## Arquitectura

Las capas las vigila ESLint (`eslint.config.js`):

- `domain/`: funciones puras. Sin React, Dexie ni navegador. Reciben la hora como parámetro.
- `data/`: lo único que importa `shared/db/db`. Los `*.repo.ts` escriben; `hooks.ts` lee de forma reactiva.
- `ui/`: llama a repositorios y hooks. Nunca abre transacciones.

En las lecturas, `undefined` significa cargando y `null` que no existe.

### Reglas fáciles de romper

- **Esquema**: una versión de Dexie ya usada no se edita. Añade `version(n + 1)` con su `upgrade` y una prueba que parta de datos anteriores.
- **Fechas**: los instantes son ISO en UTC; los días de calendario, cadenas `YYYY-MM-DD`. Usa `shared/lib/dates.ts`, nunca `new Date('YYYY-MM-DD')` ni la hora local del equipo.
- **Identificadores**: `newId()`. `crypto.randomUUID` no existe al abrir la app por http desde el móvil.
- **Sesión**: es una copia de la rutina. `planned` no cambia nunca y `performedExerciseIds` solo se rellena al finalizar; por eso un borrador no aparece como última referencia.
- **Sugerencias**: toda la lógica está en `domain/suggestions.ts`. Nunca se copia el número de series anterior.
- **Plan**: `domain/schedule.ts`. Un descanso del ciclo ocupa un día de calendario; una rutina espera hasta completarse.
- **Escrituras**: cada cambio en su transacción, leyendo dentro de ella. La interfaz puede ir un instante por detrás de lo guardado.
- **Actualización de la PWA**: nunca se recarga sola ni se ofrece durante un entrenamiento.
- **Borrado**: marca `deletedAt`. La excepción son los borradores descartados.

## Interfaz

- Textos en inglés, en frase normal, sin mayúsculas decorativas. El contenido del usuario se respeta tal cual.
- Colores solo desde los tokens de `src/index.css` y `accents.ts`; las pruebas comprueban su contraste.
- Archivo es la única familia. La jerarquía sale del ancho de letra: `display`, `heading` y texto normal.
- `SetStrip` (una celda por serie, agrupadas por ejercicio) representa un entrenamiento en toda la app. Reutilízalo.
- Zonas táctiles de 44 px como mínimo, campos de 16 px o más para que iOS no amplíe, y márgenes con `--safe-top`, `--safe-bottom` y `--kb`.
- Las secciones pendientes dicen que no están hechas. Nada de datos ni acciones simuladas.

## Git

- Documentación, comentarios y pruebas en español; código en inglés.
- Commits pequeños y solo cuando Alejo los pida.
- Nunca confirmes datos personales, copias de la base de datos ni credenciales.
