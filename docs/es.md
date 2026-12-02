# Paradox (PAI)

Controle y supervise una central de alarma Paradox EVO / MG / SP desde Gladys, en local, mediante [PAI (ParadoxAlarmInterface)](https://github.com/ParadoxAlarmInterface/pai) y un enlace serie o un módulo IP150.

## Requisitos

- PAI instalado y conectado a su central (serie o IP150), con su **interfaz MQTT** activada.
- Un broker MQTT accesible desde Gladys (p. ej. Mosquitto). Todo permanece en su red local.

## Instalación

1. En Gladys, abra **Integraciones** y la tienda de integraciones externas.
2. Busque **Paradox (PAI)** y pulse **Instalar**.
3. Espere a que arranque el contenedor.

## Configuración

En la pestaña **Configuración**, indique la dirección y el puerto del broker MQTT, su usuario y contraseña si los hay, y el **topic raíz** (el `MQTT_BASE_TOPIC` de PAI, `paradox` por defecto). Elija el modo de armado al activar una partición (total, en casa o noche). Guarde y pulse **Probar la conexión con PAI**.

## Uso

Abra la pantalla de descubrimiento: cada partición, zona y salida PGM que publica PAI se ofrece como dispositivo.

- **Partición**: un interruptor _Armada_ (activo = armar, inactivo = desarmar) y un texto _Estado_ (`disarmed`, `armed_away`, `triggered`...).
- **Zona**: un sensor de apertura (sensor de movimiento si el nombre contiene _motion_, _mouvement_, _PIR_...) y un sensor de sabotaje.
- **Salida**: un interruptor de encendido/apagado.

Los dispositivos se identifican por el nombre que les da PAI: renombrar un elemento en PAI crea un dispositivo nuevo en Gladys.

## Escenas y paneles

- **Disparadores**: _Estado de partición modificado_, _Alarma activada_ y _Sabotaje de una zona_, cada uno con filtro por dispositivo.
- **Acciones**: _Armar una partición_, _Desarmar una partición_ y _Controlar una salida PGM_ (activar, cortar, pulso); cada una devuelve `sent`.
- **Widget** _Estado de la alarma_: estado de cada partición, zonas abiertas, enlace PAI y botones _Armar todo_ / _Desarmar todo_.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-paradox-pai/issues). No publique nunca su contraseña MQTT en una incidencia.
