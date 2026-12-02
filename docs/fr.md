# Paradox (PAI)

Pilotez et surveillez une centrale d'alarme Paradox EVO / MG / SP depuis Gladys, en local, via [PAI (ParadoxAlarmInterface)](https://github.com/ParadoxAlarmInterface/pai) et une liaison série ou un module IP150.

## Prérequis

- PAI installé et relié à votre centrale (série ou IP150), avec son **interface MQTT** activée.
- Un broker MQTT joignable depuis Gladys (par ex. Mosquitto). Tout reste sur votre réseau local.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Paradox (PAI)** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur.

## Configuration

Dans l'onglet **Configuration**, saisissez l'adresse et le port du broker MQTT, son utilisateur et son mot de passe le cas échéant, et le **topic racine** (le `MQTT_BASE_TOPIC` de PAI, `paradox` par défaut). Choisissez le mode d'armement utilisé quand vous activez une partition (total, présence ou nuit). Enregistrez, puis cliquez sur **Tester la liaison avec PAI**.

## Utilisation

Ouvrez l'écran de découverte : chaque partition, zone et sortie PGM publiée par PAI est proposée comme appareil.

- **Partition** : un interrupteur _Armée_ (actif = armer, inactif = désarmer) et un texte _État_ (`disarmed`, `armed_away`, `triggered`...).
- **Zone** : un capteur d'ouverture (capteur de mouvement si le nom contient _motion_, _mouvement_, _PIR_...) et un capteur d'autoprotection.
- **Sortie** : un interrupteur marche/arrêt.

Les appareils sont identifiés par le nom que PAI leur donne : renommer un élément dans PAI crée un nouvel appareil dans Gladys.

## Scènes et tableaux de bord

- **Déclencheurs** : _État d'une partition modifié_, _Alarme déclenchée_ et _Autoprotection d'une zone_, avec un filtre par appareil.
- **Actions** : _Armer une partition_, _Désarmer une partition_ et _Commander une sortie PGM_ (activer, couper, impulsion) ; chacune renvoie `sent`.
- **Widget** _État de l'alarme_ : état de chaque partition, zones ouvertes, liaison PAI, et boutons _Tout armer_ / _Tout désarmer_.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-paradox-pai/issues). Ne publiez jamais votre mot de passe MQTT dans un ticket.
