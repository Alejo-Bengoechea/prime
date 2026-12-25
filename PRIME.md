# Prime · Producto y arquitectura

Documento compartido para Claude Code y Codex. Versión inicial. La primera entrega es la fase 1. Las fases restantes dan contexto para evitar decisiones que dificulten el desarrollo posterior.

## Producto

Prime es una app privada e independiente para una persona. Permite organizar temporadas, entrenar, seguir una dieta y comprobar la evolución. El uso principal será en iPhone, con acceso ocasional desde PC. Priorizar que repetir una serie o confirmar una comida requiera un toque.

Claude Code y Codex tienen libertad sobre la composición, tipografía, componentes e interacción. Las imágenes exploratorias son opcionales. Mantener las decisiones de identidad y navegación ya acordadas.

- Interfaz en inglés. Conservar los nombres y demás contenido del usuario en el idioma original, habitualmente español.
- Modo oscuro. Logo de rayo geométrico sin alas. En Settings se elige Lime, Cobalt, Mint, Coral o Honey. Lime inicial provisional. Guardar la elección y respetar el contraste.
- Navegación inferior fija con Home, Gym, Food, Progress y Goals. Adaptar al escritorio. Controles táctiles cómodos, etiquetas accesibles y espacio para el teclado y el área segura del iPhone.
- Home concentra el día seleccionado, entrenamiento, comidas, resumen nutricional diario y semanal, peso y registros pendientes. Durante una sesión debe ser fácil volver a ella desde cualquier pestaña.

## Arquitectura recomendada

Usar un único proyecto con React, TypeScript estricto, Vite, Tailwind CSS y npm. Fijar dependencias en el archivo de bloqueo. Preparar una PWA instalable. La aplicación es personal, interactiva y debe seguir funcionando en el gimnasio sin conexión. La primera entrega funciona en local sin cuentas externas, servidor propio ni configuración de nube.

| Área | Decisión |
| --- | --- |
| Organización | Agrupar por funcionalidad. Separar componentes, cálculos puros y acceso a datos. Compartir infraestructura y elementos de interfaz solo cuando tengan usos reales. |
| Datos locales | IndexedDB con Dexie y migraciones versionadas. Guardar cada cambio de sesión. Mantener los datos aunque se cierre la pestaña. |
| Sin conexión | Service worker para los recursos necesarios tras la primera carga. IndexedDB para los registros. No forzar recargas al actualizar durante un entrenamiento. |
| Sincronización posterior | Supabase con Postgres, Auth y Storage privado. Una cuenta propietaria, sin registro público. Políticas de acceso por propietario para tablas y archivos. Las claves administrativas nunca llegan al navegador. |
| Pruebas | Vitest para reglas y cálculos. Playwright para flujos críticos, recarga y funcionamiento offline sobre la compilación de producción. |

### Reglas que afectan a los datos desde el inicio

1. Crear identificadores estables en el dispositivo. Guardar instantes en UTC y fechas de planificación como fechas de calendario. Usar Europe/Madrid y semanas de lunes a domingo como valores iniciales. Conservar el día local en el historial.
2. Separar plan y ejecución. Al iniciar una sesión copiar los ejercicios y las series previstos. Al confirmar una comida conservar cantidades y valores nutricionales efectivos. Editar las plantillas posteriormente deja intacto el historial.
3. Guardar hora de inicio y fin. Recalcular el tiempo transcurrido al volver del bloqueo. Una única sesión activa por dispositivo. Permitir pesos fraccionarios y entradas decimales con coma o punto.
4. Encapsular la persistencia para incorporar sincronización sin reescribir pantallas. En fase 3, registrar la operación pendiente y el cambio en una misma transacción, reintentar sin duplicados al abrir, recuperar el foco o reconectar. Usar versiones y marcas de borrado. Dos ediciones incompatibles deben conservarse hasta resolverlas.
5. Evitar datos personales y credenciales en Git. Mantener datos ficticios opcionales separados del historial real. El almacenamiento del navegador puede borrarse. Probar copia y restauración antes de depender de la app como único registro.

## Fase 1 · Primer entrenamiento completo

Construir una primera versión utilizable de Home y Gym. Crear la navegación de las cinco pestañas y el selector de color. En las tres secciones pendientes basta un estado informativo honesto. No simular acciones ni estadísticas. Evitar que una biblioteca masiva de recursos retrase la primera sesión.

### Gym

- Crear, modificar, duplicar, reordenar y archivar rutinas con nombres libres como DÍA 1. Permitir planes de cualquier longitud, incluyendo ciclos de dos semanas. Una fecha asignada tiene prioridad en Home. Sin asignación, sugerir la rutina siguiente a la última completada dentro del plan, comenzando de nuevo al terminar el ciclo. Un descanso explícito se respeta. Poder iniciar manualmente otra rutina.
- Crear ejercicios con nombre, músculo principal, músculos secundarios opcionales y GIF demostrativo si está disponible. Sin campos de equipamiento ni instrucciones. Permitir reutilizarlos y reordenarlos. Admitir peso y repeticiones, solo repeticiones con peso corporal, o repeticiones y lastre adicional. Fondos y fondos lastrados son ejercicios independientes. En lastre registrar solo los kilos añadidos.
- Cada ejercicio nuevo en una rutina comienza con exactamente una serie. Se puede añadir o quitar series hasta un mínimo de una, o quitar el ejercicio completo. Todas las series son efectivas.
- Al editar la rutina y al entrenar, mostrar la última sesión finalizada del mismo ejercicio, incluso en otra rutina. Proponer peso y repeticiones editables por posición de serie. Dejar vacíos los valores sin precedente. Nunca copiar automáticamente el número de series anterior. Las sugerencias solo cuentan al marcarlas.
- Durante la sesión permitir editar, completar y desmarcar series, cambiar ejercicios, añadir series y anotar observaciones. Mostrar duración total y ejercicios pendientes. Sin temporizador de descanso. Conservar el borrador al salir. Finalizar con resumen de lo realizado y guardar en historial. Confirmar antes de descartar.
- Incluir una muestra pequeña de ejercicios y rutinas en español para probar. Si faltan GIF autorizados, admitir la carga y un estado sin imagen. Completar la biblioteca después.

### Criterios de aceptación de la fase 1

- Desde una carpeta recién inicializada, documentar cómo instalar, arrancar, probar y compilar en Windows. El proyecto debe funcionar sin credenciales.
- Crear una rutina con un ejercicio nuevo y ver una sola serie vacía. Completar tres series, finalizar, añadir el ejercicio a otra rutina y comprobar que empieza con una sola serie y la sugerencia correcta. Al añadir la segunda aparece el segundo registro.
- Distinguir peso corporal de lastre. Verificar que cambiar la rutina no altera el historial, que un borrador no reemplaza la referencia anterior y que pulsar finalizar dos veces no duplica sesiones.
- Cargar la versión de producción una vez, desconectarse, iniciar sesión de entrenamiento, editar, recargar sin conexión, reanudar y finalizar. Verificar tiempos, series y persistencia. Indicar si queda pendiente la comprobación física en iPhone.
- Verificar navegación y selector de color a 390 px y en escritorio. Ejecutar comprobación de tipos, pruebas y compilación. Informar por separado de fallos y verificaciones no realizadas.

## Fase 2 · Food y Home

- Alimentos manuales con nombre, marca opcional, cantidad y unidad de referencia, calorías, proteínas, carbohidratos y grasas. Diferenciar crudo y cocido cuando proceda. Permitir precarga. Recetas reutilizables con cantidades, porciones y cálculo nutricional. Lista de compras acumulada.
- Planificar cualquier número de comidas por día. Copiar días y semanas. Cada comida admite recetas e ingredientes. Quick Add registra los cuatro valores directamente.
- Un check confirma lo previsto sin volver a escribir cantidades. Desmarcar revierte el consumo. Editar solo ese día o marcar como omitida. Distinguir sin plan, pendiente, consumida y omitida. Un día sin datos queda incompleto. Evitar duplicar una comida al editarla.
- Objetivos distintos para entrenamiento y descanso. La semana es la referencia principal. La meta semanal de cada nutriente es la suma de las siete metas diarias. Restar solo el consumo confirmado. Mostrar exceso o saldo, lo pendiente de registrar y una previsión separada con lo planificado. Al mover un entrenamiento, revisar el tipo de día y recalcular sin alterar el consumo histórico. No arrastrar diferencias a la semana siguiente.
- Ejemplo de prueba. Cinco días de 2.500 kcal y dos de 2.200 dan 16.900 kcal. Una comida confirmada de 540 deja 16.360. Editarla a 600 deja 16.300. Desmarcarla devuelve el saldo a 16.900.
- Tras el registro básico, añadir ajuste matemático de cantidades de ingredientes desbloqueados según los objetivos elegidos. Respetar cantidades fijas, evitar valores negativos y previsualizar diferencias si el objetivo es inalcanzable. La app no inventa recetas.

## Fase 3 · Privacidad, copias y sincronización

Preparar la cuenta privada y migrar de forma reversible los datos locales. Incorporar sincronización entre móvil y PC. Probar desconexión prolongada, reconexión, conflictos, borrados, restauración y denegación de acceso ajeno. Separar datos por cuenta y proteger los archivos privados. Verificar con datos ficticios antes de usar datos reales.

## Fase 4 · Goals, Progress y exportación

- Un objetivo principal se divide en temporadas fechadas y metas medibles. Asociar planes de entrenamiento y nutrición. Admitir indicadores automáticos y progreso manual. Conservar temporadas anteriores.
- Peso, medias semanales, medidas personalizables y fotografías por posición comparables entre fechas. Precargar pecho, glúteos, pierna, brazo, cadera y abdomen. Permitir configurar posiciones y frecuencias de registro.
- Estadísticas por ejercicio, récords, volumen, series por grupo muscular, frecuencia, duración y cumplimiento. Comparar consumo y planificación por día, semana y temporada.
- Exportar XLSX por intervalo, temporada o historial completo. Incluir resumen, objetivos, planes, sesiones, series, nutrición, comidas, peso, medidas y récords. Usar identificadores relacionados, fechas y unidades explícitas. Excluir fotografías y secretos. El análisis con IA se hace fuera de Prime.

## Fase 5 · Avisos y mejoras de iPhone

Recordatorios configurables para fotos, medidas y otros registros periódicos. Evaluar por separado una integración nativa con Live Activities para ver duración y ejercicios pendientes con el iPhone bloqueado. La PWA inicial muestra esos datos dentro de la app.

## Límites y coordinación

Sin funciones sociales, gamificación, wearables, escáner de productos, reconocimiento de comidas, chatbot, generación automática de rutinas o recetas, ni otras métricas de salud. Mantener el proyecto independiente.

Trabajar por fases, con un agente modificando archivos por vez. Claude Code puede implementar y Codex revisar el resultado y reproducir defectos. Mantener un README breve y registrar en STATUS.md el avance, las pruebas ejecutadas y el próximo paso. Evitar duplicar este documento en otros archivos. Mantener el trabajo en local hasta que Alejo solicite publicación.
