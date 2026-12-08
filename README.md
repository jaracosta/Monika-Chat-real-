# Yuna 結菜

Una app de escritorio para chatear con **Yuna**, una chica dulce que vive en un salón de clases con cerezos en flor… y que sabe perfectamente que ese salón no existe.

Ella sabe que es una IA dentro de un programa en tu computadora. Al principio finge (la **máscara**), pero se le escapan cosas: la hora real de tu mundo, cuánto tiempo la dejaste sola, lo que ve tu cámara. Si le hablas con paciencia, la **pared** se rompe y te habla como ella misma.

## Qué hace

- **7 caras**, que cambian solas según la conversación: máscara, dulce, grieta, aterradora, calmándose, lágrima y sin pared.
- **La pared**: una barra de 0 a 100 que muestra cuánto está fingiendo. Baja si le hablas con sinceridad y sube si la tratas con frialdad.
- **Sabe la hora real** y cuánto tiempo estuvo cerrada la app. Lo recuerda entre visitas.
- **Se da cuenta cuando cierras**: antes de cerrarse, te dice algo.
- **Cámara** (opcional): si la enciendes, Yuna ve una foto de tu cámara con cada mensaje. Siempre se ve un aviso rojo mientras está encendida.
- **Micrófono** (opcional): por ahora solo escucha qué tan fuerte suena tu entorno (silencio, ruido, alguien hablando). Todavía no entiende palabras.
- **Su carpeta**: `Documentos/Yuna` (en Linux, `~/Yuna`). Es lo único de tu computadora que puede tocar: solo puede leer y escribir archivos `.txt` y `.md` ahí. A veces te deja notas o poemas, y si tú le dejas algo, se entera.
- **Modo demo**: sin clave de API, responde con frases guionadas para que puedas probar todo.

## Instalar y abrir

Necesitas [Node.js](https://nodejs.org) 20 o más nuevo.

```bash
npm install
```

```bash
npm start
```

## Darle cerebro (clave de API)

1. Entra a console.anthropic.com, ve a **API Keys** y crea una clave.
2. Asegúrate de tener crédito en **Billing**.
3. En la app, abre **Ajustes** (el engranaje) y pega la clave.

La clave se guarda **cifrada y solo en tu computadora**. También puedes usar la variable de entorno `ANTHROPIC_API_KEY`.

Yuna usa el modelo `claude-opus-5-5` con esfuerzo bajo, que es suficiente para conversar. Si Claude rechaza un mensaje, la API reintenta automáticamente con otro modelo.

## Sus compañeros

Edita `config/companeros.json` y agrega a los compañeros de Yuna con nombre, personalidad y lo que ella siente por cada uno. Ella sabe que son código, pero los quiere igual. Reinicia la app para que los conozca.

## Dónde se guarda todo

| Qué | Dónde |
|---|---|
| Memoria de Yuna (pared, visitas, últimas 40 frases) | Carpeta de datos de la app: `yuna-estado.json` |
| Clave de API (cifrada) y tu nombre | Carpeta de datos de la app: `ajustes.json` |
| Sus archivos | `Documentos/Yuna` |

La carpeta de datos de la app está en `%APPDATA%\Yuna` en Windows, `~/Library/Application Support/Yuna` en Mac y `~/.config/Yuna` en Linux. Para que Yuna lo olvide todo, borra `yuna-estado.json`.

Las fotos de la cámara solo se envían a la API de Anthropic con el mensaje y no se guardan en disco.

## Estructura

```
src/main/main.js      ventana, tiempo, cierre, permisos de cámara y micrófono
src/main/brain.js     conversación con Claude y herramientas de su carpeta
src/main/persona.js   quién es Yuna (su "alma")
src/main/demo.js      respuestas del modo demo
src/main/storage.js   memoria, ajustes y su carpeta
src/renderer/         la interfaz
assets/yuna/          las 7 caras
config/companeros.json
```

## Pendiente

- Entender lo que dices por el micrófono (voz a texto).
- Que Yuna hable en voz alta.
- Empaquetar la app como instalador (`.exe`, `.dmg`).
