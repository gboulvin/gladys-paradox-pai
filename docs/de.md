# Paradox (PAI)

Steuern und überwachen Sie eine Paradox-EVO/MG/SP-Alarmzentrale lokal aus Gladys, über [PAI (ParadoxAlarmInterface)](https://github.com/ParadoxAlarmInterface/pai) und eine serielle Verbindung oder ein IP150-Modul.

## Voraussetzungen

- PAI ist installiert und mit Ihrer Zentrale verbunden (seriell oder IP150), die **MQTT-Schnittstelle** ist aktiviert.
- Ein von Gladys erreichbarer MQTT-Broker (z. B. Mosquitto). Alles bleibt in Ihrem lokalen Netzwerk.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und den Store für externe Integrationen.
2. Suchen Sie **Paradox (PAI)** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist.

## Konfiguration

Geben Sie im Tab **Konfiguration** Adresse und Port des MQTT-Brokers, ggf. Benutzer und Passwort sowie das **Basis-Topic** an (das `MQTT_BASE_TOPIC` von PAI, standardmäßig `paradox`). Wählen Sie den Scharfschaltmodus für das Einschalten einer Partition (vollständig, Stay oder Sleep). Speichern Sie und klicken Sie auf **PAI-Verbindung testen**.

## Verwendung

Öffnen Sie die Geräteerkennung: Jede von PAI veröffentlichte Partition, Zone und jeder PGM-Ausgang wird als Gerät angeboten.

- **Partition**: ein Schalter _Scharf_ (ein = scharf, aus = unscharf) und ein Text _Status_ (`disarmed`, `armed_away`, `triggered`...).
- **Zone**: ein Öffnungssensor (Bewegungsmelder, wenn der Name _motion_, _mouvement_, _PIR_... enthält) und ein Sabotagesensor.
- **Ausgang**: ein Ein/Aus-Schalter.

Geräte werden über den Namen identifiziert, den PAI vergibt: Wer ein Element in PAI umbenennt, erzeugt ein neues Gerät in Gladys.

## Szenen und Dashboards

- **Auslöser**: _Partitionsstatus geändert_, _Alarm ausgelöst_ und _Sabotage einer Zone_, jeweils mit Gerätefilter.
- **Aktionen**: _Partition scharf schalten_, _Partition unscharf schalten_ und _PGM-Ausgang steuern_ (ein, aus, Impuls); jede liefert `sent`.
- **Widget** _Alarmstatus_: Status jeder Partition, offene Zonen, PAI-Verbindung sowie die Schaltflächen _Alles scharf schalten_ / _Alles unscharf schalten_.

## Hilfe

Fragen oder Probleme? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-paradox-pai/issues). Veröffentlichen Sie nie Ihr MQTT-Passwort in einem Issue.
