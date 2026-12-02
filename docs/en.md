# Paradox (PAI)

Control and monitor a Paradox EVO / MG / SP alarm panel from Gladys, locally, through [PAI (ParadoxAlarmInterface)](https://github.com/ParadoxAlarmInterface/pai) and a serial link or an IP150 module.

## Requirements

- PAI installed and connected to your panel (serial or IP150), with its **MQTT interface** enabled.
- An MQTT broker reachable from Gladys (e.g. Mosquitto). Everything stays on your local network.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Paradox (PAI)** and click **Install**.
3. Wait for the container to start.

## Configuration

In the **Configuration** tab, enter the address and port of the MQTT broker, its user and password if any, and the **root topic** (the `MQTT_BASE_TOPIC` of PAI, `paradox` by default). Choose the arming mode used when you switch a partition on (full, stay or sleep). Save, then click **Test the PAI connection**.

## Usage

Open the discovery screen: every partition, zone and PGM output PAI publishes is offered as a device.

- **Partition**: an _Armed_ switch (on = arm, off = disarm) and a _State_ text (`disarmed`, `armed_away`, `triggered`...).
- **Zone**: an open sensor (a motion sensor when the name contains _motion_, _mouvement_, _PIR_...) and a tamper sensor.
- **Output**: an on/off switch.

Devices are identified by the name PAI gives them: renaming an element in PAI creates a new device in Gladys.

## Scenes and dashboards

- **Triggers**: _Partition state changed_, _Alarm triggered_ and _Zone tamper_, each with a device filter.
- **Actions**: _Arm a partition_, _Disarm a partition_ and _Control a PGM output_ (on, off, pulse); each returns `sent`.
- **Widget** _Alarm status_: state of each partition, open zones, PAI link, and _Arm all_ / _Disarm all_ buttons.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-paradox-pai/issues). Never post your MQTT password in an issue.
