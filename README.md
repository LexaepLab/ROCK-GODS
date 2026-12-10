# ROCK GODS: El Ascenso de los Dioses del Rock · Prototipo Fase 1

Juego musical vertical para móvil, tipo Guitar Hero, con 5 carriles, batallas contra dioses controlados por IA y canciones de tu propio teléfono.

## 1. Probarlo ya (sin instalar nada)
Abre el enlace publicado del prototipo en Chrome (Android) o Safari (iPhone). Para tenerlo como app: menú ⋮ → "Agregar a la pantalla principal".

## 2. Correrlo en tu computadora
```bash
cd www
python3 -m http.server 8080      # o: npx serve .
```
Abre `http://localhost:8080` y activa la vista de celular en las herramientas de desarrollador (F12).
Se necesita un servidor porque el código usa módulos de JavaScript, y abrir `index.html` con doble clic no funciona.

## 3A. Obtener el APK sin instalar Android Studio (GitHub Actions)
1. Crea una cuenta gratuita en github.com y luego un repositorio nuevo (puede ser privado).
2. Usa "Add file" → "Upload files" y arrastra **todo el contenido** de esta carpeta, incluida la carpeta oculta `.github`. Sin la carpeta `node_modules`.
3. Entra a la pestaña **Actions**, elige **Compilar APK** y pulsa **Run workflow**. Tarda unos 5 a 8 minutos.
4. Abre la ejecución terminada y descarga **ROCK-GODS-apk** en la sección *Artifacts*. Es un zip con `app-debug.apk` dentro.
5. Pasa el APK a tu teléfono, ábrelo y acepta "Instalar apps de origen desconocido".

## 3B. Generar la app para Android e iOS en tu computadora (Capacitor)
Requisitos: Node 18+, **Android Studio** (para Android) y **Xcode en una Mac** (para iOS).
```bash
npm install
npx cap add android            # solo la primera vez (ya viene incluido)
npx cap add ios                # solo la primera vez, en una Mac
npx cap sync                   # copia www/ a los proyectos nativos
npx cap open android           # Run ▶ para probar en tu teléfono · Build → Build APK(s)
npx cap open ios               # en Xcode: elige tu iPhone y pulsa Run
```
Ya viene configurado:
- **Orientación vertical** en Android (`AndroidManifest.xml`). En iOS se fija en Xcode, en *General → Device Orientation → Portrait*.
- **ID de la app:** `mx.rockgods.game`, en `capacitor.config.json`.
- **Cambios en el juego:** si editas algo en `www/`, vuelve a correr `npx cap sync`.

## 4. Cómo se juega
- Toca el carril cuando la nota llegue al círculo. Las **sostenidas** se mantienen presionadas y las **dobles** se tocan con dos dedos.
- Las **ráfagas** (notas con flecha) son secuencias rápidas: si las completas, ganas un bono.
- Las **notas de poder** (estrella dorada) cargan tu habilidad. Con 50 % de carga se enciende el botón **PODER**.
- **Multiplicador:** x2 a las 10 notas seguidas, x3 a las 20 y x4 a las 30.
- **Energía:** sube al acertar y baja al fallar. Si llega a cero, pierdes.
- **Batalla:** son 3 rondas sobre la misma canción.
  1. **Precisión**
  2. **Habilidades:** solo aquí se puede usar el PODER.
  3. **Desafío final:** sección más difícil, con el patrón característico del rival.

  Gana quien se lleve 2 de las 3 rondas.
- **En PC:** teclas A S D F G o 1-5, Q o Enter para el poder y Espacio para pausar.

## 5. Tu música
**Mi música → Elegir canción.** Se aceptan MP3, WAV, M4A/AAC y FLAC sin protección DRM. El juego lee el título y el artista (ID3), detecta el BPM, los pulsos y la intensidad, y genera el mapa en las 3 dificultades. Si salen demasiadas o muy pocas notas, cambia la densidad y la canción se vuelve a analizar. **Tu canción nunca sale del teléfono.**

## 6. Documentación
- `docs/ARQUITECTURA.md`: por qué se eligió este motor, los módulos, la mecánica implementada, las limitaciones y el plan de fases.
- `docs/PRUEBAS_FASE1.md`: pruebas realizadas y resultados.

## Créditos
- **Arte de Baco y Anubis:** documento de diseño ROCK GODS v1.
- **Pista demo "Ensayo en la Cochera":** composición original, sintetizada en tiempo real por el juego.
