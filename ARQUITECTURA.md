# ROCK GODS: motor, arquitectura y plan de fases

## 1. Selección del motor

| Criterio | Unity 6 | Godot 4 | Web (HTML5 Canvas + Web Audio) + Capacitor |
|---|---|---|---|
| Android e iOS | Sí, muy maduro | Sí. iOS exige Mac y algo más de configuración | Sí, con el mismo código (Capacitor genera los proyectos de Android Studio y Xcode) |
| Juego 2D tipo cómic | Bueno, pero el motor está pensado para 3D | Excelente, con un 2D nativo y ligero | Muy bueno para 2D, con ilustraciones y efectos en Canvas |
| Análisis de audio propio (BPM, pulsos) | Requiere plugins nativos o código C# sobre PCM | Se puede, pero el acceso a PCM de archivos externos es limitado | Web Audio decodifica MP3, WAV, AAC/M4A y FLAC y entrega PCM directo para analizar |
| Selector de archivos del sistema | Plugin nativo de pago o desarrollo propio | Plugin o desarrollo propio | Lo trae el sistema (input de archivos), y en Capacitor puede usarse un plugin oficial |
| Latencia de audio | Muy buena | Buena | Aceptable en Android moderno, compensada con calibración por dispositivo |
| Costo y licencia | Gratuito con límites de ingresos | Libre (MIT), sin regalías | Libre |
| Tamaño de la app | 40 a 80 MB | 25 a 40 MB | 3 a 10 MB |
| Iterar y probar | Hay que compilar | Hay que compilar | Se prueba al instante en el navegador del celular con un enlace |

**Decisión para la Fase 1 (prototipo): Web + Capacitor.** El documento de diseño deja abierta la opción "Unity, Godot u otra tecnología". Elegí esta por cuatro razones:

1. **El riesgo principal del proyecto es la música del jugador.** Web Audio decodifica los formatos comunes y entrega el audio crudo para analizarlo en el teléfono, que es justo lo que había que validar primero.
2. **Validación inmediata.** El prototipo se juega hoy en cualquier Android o iPhone desde un enlace, sin instalar nada. Así se prueba si el núcleo musical es divertido antes de invertir en producción.
3. **Un solo código para Android e iOS.** Capacitor lo empaqueta como app nativa para las dos tiendas.
4. **Encaja con el arte.** Es arte 2D tipo cómic, ilustraciones con efectos, y no necesita 3D.

**Recomendación para la producción comercial (Fase 8):** revalorar si conviene migrar a **Godot 4**, cuando haya animación compleja de personajes (esqueletos 2D), escenas narrativas largas y mucho contenido. La lógica del juego está separada en módulos sin dependencias del motor (mapas de notas, puntuación, IA, batalla y guardado), así que se puede portar a GDScript casi uno a uno. Si se quisieran personajes 3D, Unity sería la opción.

## 2. Arquitectura modular

```
www/
├── index.html               Pantallas (DOM) + canvas del juego
├── css/style.css            Interfaz adaptable con zonas seguras (notch)
├── img/                     Arte de personajes (del documento de diseño)
└── js/
    ├── main.js              Arranque y bucle principal
    ├── game.js              Controlador de partida: une todos los módulos
    ├── core/
    │   ├── util.js          Utilidades
    │   └── save.js          Guardado local del perfil, ajustes y recompensas
    ├── audio/
    │   ├── audioEngine.js   Buses de música y efectos, instrumentos sintetizados, efectos de juego
    │   └── demoSong.js      Pista demo ORIGINAL "Ensayo en la Cochera" + su rejilla rítmica
    ├── library/
    │   ├── musicLibrary.js  Selector de archivos, metadatos ID3, decodificación, errores claros
    │   └── analyzer.js      Pulsos, BPM por autocorrelación, fase, intensidad y cuantización
    ├── rhythm/
    │   ├── chartGen.js      Generador de mapas de 5 carriles por dificultad
    │   ├── scorer.js        Calificaciones, combo, multiplicador, energía y habilidades
    │   ├── rhythmEngine.js  Entrada táctil, ventanas de precisión, sostenidas, ráfagas, dobles, latencia
    │   └── renderer.js      Escenario de la cochera, carriles, notas, efectos y HUD (Canvas 2D)
    ├── characters/
    │   └── characters.js    Datos de los dioses: estadísticas, habilidades y diálogos
    ├── battle/
    │   ├── rivalAI.js       Rival IA con perfiles de precisión y error por dificultad
    │   └── battle.js        Estructura de 3 rondas y resolución del duelo
    └── ui/
        └── screens.js       Menú, preparación, biblioteca, ajustes, calibración, VS y resultados
```

Flujo de datos:

```
Canción (demo o archivo) → rejilla rítmica {t, fuerza, subdivisión, intensidad}
    → chartGen → notas → RhythmSession (jugador) ─┐
                       → RivalAI (mismas notas) ──┴→ Scorer → Battle → Resultados → Save
```

Reglas de diseño que respeta el código:

- **La habilidad decide.** Los poderes nunca tocan notas por el jugador: solo cambian el escudo, los bonos o la energía. Las estadísticas modifican a lo mucho entre ±8 % y +20 %.
- **El rival juega limpio.** Toca el mismo mapa con las mismas reglas de puntuación (clase `Scorer`). Su nivel sale de un perfil de probabilidades de PERFECT, GREAT, GOOD y MISS. Falla más en ráfagas y en la ronda final, y después de un fallo se desconcentra.
- **La música no sale del teléfono.** Se decodifica y analiza en el dispositivo y no hay ninguna llamada de red.

## 3. Mecánica implementada (Fase 1)

| Elemento | Estado |
|---|---|
| 5 carriles, orientación vertical, una mano | Hecho |
| Notas simples, dobles, sostenidas, ráfagas y de poder | Hecho |
| Deslizamientos | Pendiente (Fase 2) |
| PERFECT, GREAT, GOOD y MISS | Ventanas por dificultad (Fácil 50/90/135 ms, Normal 45/80/120, Difícil 40/70/105) |
| Combo y multiplicador | x2 a las 10 notas seguidas, x3 a las 20 y x4 a las 30 |
| Barra de energía | Sube al acertar y baja al fallar. Si llega a cero, pierdes |
| Indicador de precisión | Barra de temprano/tarde con los últimos 24 toques |
| Dificultades Fácil, Normal y Difícil | Hecho. Experto queda para después |
| Calibración de latencia | Prueba con clics y ajuste fino de ±250 ms |
| Biblioteca local + BPM + pulsos + intensidad | Hecho. Permite volver a analizar con 3 densidades |
| Personajes Baco y Anubis con habilidad y estadísticas | Hecho |
| Batalla de 3 rondas contra IA | Hecho, con presentación, diálogo, rondas, resultado y recompensas |
| Guardado local | XP, nivel, oro, fans, reputación, récords, ajustes y victorias/derrotas |

## 4. Limitaciones conocidas y soluciones previstas

- **Spotify, Apple Music y YouTube Music:** no entregan su audio a otras apps (DRM y términos de uso), así que solo se usan archivos locales sin protección.
- **La biblioteca dura lo que la sesión:** se pierde al cerrar la app. En la Fase 2, con Capacitor, se guardará el permiso de acceso al archivo (URI persistente en Android, *security-scoped bookmark* en iOS) en lugar de copiar la canción.
- **El análisis automático no es perfecto:** puede fallar con cambios de tempo, música en vivo o síncopas fuertes. Por eso se pueden elegir 3 densidades y volver a analizar. Está pendiente un ajuste manual de tempo y desfase.
- **La latencia varía con el audio Bluetooth.** Se compensa con la calibración por dispositivo.
- **Thor, Persefone, Duende Maldito y Xochiquétzal** están bloqueados hasta la Fase 6. La ilustración de Thor del documento se parece mucho a una versión comercial existente del personaje, así que en su fase se le hará un diseño propio.

## 5. Plan de fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Prototipo musical: notas, 5 carriles, sincronía, combos, puntuación, primer personaje y primera batalla | **Entregada, pendiente de tu validación** |
| 2 | Biblioteca persistente, deslizamientos, ajuste manual del mapa y vista previa | Siguiente |
| 3 | Personaje completo: animaciones de entrada, victoria, derrota y habilidad, y árbol de habilidades | |
| 4 | Batallas: niveles de IA, alianzas y patrones característicos de cada rival | |
| 5 | Historia: la cochera, creación de banda y Capítulo 1 (jefe: El Rey de los Covers) | |
| 6 | Los seis dioses con sus habilidades y rivalidades | |
| 7 | Campaña completa, El Silencio y finales | |
| 8 | Optimización, tiendas, privacidad, clasificación por edad y lanzamiento | |
