# ARENA CERO

Shooter simple en primera persona 3D para navegador, íntegramente en español. Un operador contra el
**CENTINELA-07**, una IA de combate autónoma, en una arena cerrada de estética sci-fi táctica.
Rondas interminables: cada baja incrementa la ronda, cura al jugador y hace más fuerte al rival.

Todo el contenido es local: **Three.js r160** está incluido en `vendor/`, las fuentes en `fonts/`,
las texturas se generan proceduralmente en canvas y el audio se sintetiza con Web Audio API.
No se necesita conexión a internet ni compilación.

![imagen-del-juego](../instant/images/shooter.png)

## Cómo jugar

Los módulos ES requieren servirse por HTTP (no basta con abrir `index.html` con `file://`).
Desde la carpeta del proyecto:

```bash
python3 -m http.server 8000
# o bien: npx serve .
```

Abre <http://localhost:8000> en Chrome, Edge o Firefox recientes (con WebGL 2) y pulsa
**INICIAR COMBATE** o `Enter`.

### Controles

| Tecla | Acción |
| --- | --- |
| `↑` / `↓` (o `W` / `S`) | Avanzar y retroceder |
| `←` / `→` | Girar la vista |
| `A` / `D` | Desplazamiento lateral (esquivar) |
| `Shift` | Correr |
| `Espacio` | Disparar (automático mientras se mantiene pulsado) |
| `R` | Recargar (1,4 s, cargador de 30) |
| `Esc` | Pausa / continuar |
| `Enter` | Iniciar / reintentar / continuar |
| `M` | Silenciar sonido |
| Ratón | Mirar y apuntar: gira la cámara (horizontal y vertical) |
| Clic izquierdo | Disparar (y capturar el cursor si el navegador lo permite) |

### Ratón y cámara

- Al pulsar **INICIAR COMBATE** o **CONTINUAR** se intenta capturar el cursor (pointer lock) para
  tener giro libre de 360° sin que el puntero salga de la ventana. Con `Esc` se libera y se pausa.
- Si el navegador o el entorno no permiten capturar el cursor, el juego pasa a **modo ratón libre**:
  basta con mover el ratón sobre la arena para girar la cámara y hacer clic para disparar. En ese
  modo las flechas `←` `→` siguen disponibles para giros largos.
- En ambos modos el clic izquierdo dispara y `↑` `↓` / `A` `D` mueven al operador.

### Mecánicas

- **Apuntería asistida para teclado**: si el CENTINELA está a la vista dentro de un cono de 11°,
  la mira se vuelve roja con anillo de bloqueo y dispara sobre su pecho (o su cabeza si solo
  asoma esa parte). Fuera de ese cono, el disparo es un rayo con dispersión.
- **Enemigo**: elige posición, rodea obstáculos, dispara en ráfagas de 3 proyectiles (4 desde la
  ronda 4) y telegrafía cada ráfaga con un láser rojo y un destello en su visor. Si lo esquivas
  con `A`/`D`, falla.
- **Progresión**: ronda 1 → 100 de vida enemiga y 100 puntos por baja; cada ronda suma 30 de vida
  y 50 puntos por baja. Al eliminar al rival recuperas 22 de integridad y munición, y tras 2,4 s
  reaparece una versión más fuerte.
- **Récord personal**: se guarda en `localStorage` (`arenaCero.best`).
- **HUD**: integridad del operador, vida del CENTINELA con estado de su IA, ronda, puntos,
  munición, progreso de recarga, marcador de impacto, flash y dirección del daño, anuncios.
- **Accesibilidad y confort**: sonido silenciable, respeto por `prefers-reduced-motion`, diseño
  adaptable y mensaje claro si WebGL no está disponible.

## Estructura

```
index.html            Marcado del HUD, menú, pausa, fin de partida y mapa de importación
css/style.css         Estética táctica sci-fi y reglas responsive
js/main.js            Bucle principal, estados, entrada, movimiento, disparo, rondas y HUD
js/arena.js           Arena 40×40, geometría, colisionadores, línea de visión y puntos de aparición
js/enemy.js           Modelo, animación e IA del CENTINELA-07
js/weapon.js          Modelo del arma en primera persona (escena propia superpuesta)
js/effects.js         Trazadoras, chispas, impactos, pulsos, luces y explosión
js/audio.js           Sonido sintetizado (motor de audio Web Audio)
js/textures.js        Texturas procedurales en canvas
js/hud.js             Actualización del HUD y pantallas superpuestas
vendor/three.module.js  Three.js r160 (copia local)
fonts/                Orbitron y Rajdhani (woff2)
```

## Notas técnicas

- El arma se dibuja en una segunda escena con `renderer.autoClear = false` y `clearDepth()`
  para que nunca atraviese paredes.
- `window.arenaCero` expone `{ game, player, enemy, arena, camera, scene, effects, weapon, THREE }`
  como gancho de depuración.
- El juego no usa texturas ni sonidos externos: todo se genera en tiempo de carga.
