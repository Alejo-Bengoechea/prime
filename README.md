# Prime

App personal de entrenamiento y alimentación. PWA local-first: funciona sin conexión, sin cuentas y sin servidor propio. Los requisitos están en [PRIME.md](PRIME.md) y el estado actual en [STATUS.md](STATUS.md).

## Poner en marcha (Windows)

Hace falta [Node.js](https://nodejs.org) 22.13 o posterior. No se necesita ninguna credencial ni archivo `.env`. En PowerShell, desde la carpeta del proyecto:

```powershell
npm ci
```

```powershell
npm run dev
```

Abre http://localhost:5173. Si PowerShell dice que la ejecución de scripts está deshabilitada, usa `npm.cmd` en lugar de `npm`.

## Usar la app

La versión de producción es la que funciona sin conexión y la que conviene usar para registrar entrenamientos:

```powershell
npm run build
```

```powershell
npm run preview
```

Abre http://localhost:4173.

> **Los datos viven en el navegador y dependen de la dirección.** `localhost:5173` (desarrollo) y `localhost:4173` (producción) guardan historiales distintos. Todavía no hay copia de seguridad: borrar los datos del sitio borra el historial.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Desarrollo con recarga, en el puerto 5173 |
| `npm run build` | Compila en `dist/` |
| `npm run preview` | Sirve `dist/` en el puerto 4173 |
| `npm run typecheck` | Tipos |
| `npm run lint` | ESLint, incluidos los límites entre capas |
| `npm test` | Reglas, cálculos y persistencia con Vitest |
| `npm run test:e2e` | Flujos críticos con Playwright sobre la compilación de producción |
| `npm run check` | Todo lo anterior seguido |
| `npm run icons` | Regenera los iconos a partir del logo |

La primera vez que ejecutes las pruebas de Playwright, instala sus navegadores:

```powershell
npx playwright install chromium webkit
```

Las pruebas usan el puerto 4174 y la carpeta `dist-e2e/`, así que se pueden lanzar con la app abierta.

## Verla en el iPhone

En la misma red wifi, `npm run preview -- --host` muestra una dirección del tipo `http://192.168.x.x:4173` que se puede abrir en Safari. Sirve para revisar el diseño, pero **no para instalarla ni usarla sin conexión**: iOS solo permite el service worker en direcciones HTTPS.

## Estructura

```
src/
  app/         Navegación, rutas y actualización de la PWA
  features/    home, gym, settings, upcoming (secciones pendientes)
    <nombre>/domain   Reglas y cálculos puros
    <nombre>/data     Acceso a IndexedDB y lecturas reactivas
    <nombre>/ui       Pantallas y componentes
  shared/      Base de datos, utilidades e interfaz común
e2e/           Pruebas de Playwright
```
