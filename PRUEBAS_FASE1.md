# Pruebas de la Fase 1

Se probó en Chromium automatizado con pantalla de celular (390×844, táctil). Un bot tocó las notas en tiempo real usando el reloj de audio.

| # | Prueba | Resultado |
|---|---|---|
| 1 | Batalla completa Baco vs Anubis en Normal | Llega a resultados. Se jugaron 406 notas (sostenidas, ráfagas, dobles y de poder), hubo 3 rondas con su ganador, la IA usó su habilidad en la ronda 2 y se entregaron las recompensas |
| 2 | Arcade con Anubis en Difícil | Llega a resultados. Las 340 notas incluyeron 12 sostenidas, ráfagas y dobles. El Mosh Pit sumó su bono |
| 3 | Mapas por dificultad (pista demo) | Fácil: 215 notas, con 0.21 s mínimo entre notas. Normal: 329 notas. Difícil: 441 notas, con 21 dobles y 9 ráfagas |
| 4 | Derrota por energía | Aparece "¡Sin energía!" con la frase del rival, y Reintentar funciona |
| 5 | Pausa | El juego y el audio se congelan, y al continuar sigue donde iba |
| 6 | PODER fuera de la ronda 2 en batalla | Se bloquea con aviso |
| 7 | Importar un archivo que no es audio | Muestra un mensaje claro y deja elegir otro |
| 8 | Importar canción de prueba (128 BPM) | Detectó 128 BPM y 190 golpes, la partida inició y el audio se reprodujo |
| 9 | Volver a analizar con otra densidad | Funciona |
| 10 | Calibración con toques 80 ms tarde | Midió +80 ms y se guardó |
| 11 | Pantallas de 360×640, 390×844 y tablet 800×1280 | Sin desbordes, y el HUD se adapta |
| 12 | Errores de JavaScript | Ninguno |

## Errores encontrados y corregidos durante las pruebas
1. El fondo animado del menú fallaba sin partida activa.
2. El botón PODER tapaba la barra de dominio en batalla.
3. Los textos PERFECT se cortaban en los carriles de la orilla.
4. Casi no aparecían notas sostenidas; ahora se generan en los tiempos fuertes.
5. En la calibración, los toques extra sobrescribían el resultado.
6. El nombre de Xochiquétzal se desbordaba en la tarjeta de personaje bloqueado.

## Falta validar en dispositivos reales
- Latencia y respuesta táctil en tu Android, con bocina y con audífonos (para eso está la calibración).
- Decodificación de FLAC y M4A en iPhone (Safari).
- Rendimiento en gama baja: la opción "Reducir efectos" baja las partículas.
