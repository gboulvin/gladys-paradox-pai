# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-02

### Added

- First version of the Paradox (PAI) integration, created from the Gladys JavaScript template.
- Paradox EVO / MG / SP support through PAI's MQTT broker, entirely local: partitions (arm/disarm switch and state text), zones (open or motion sensor, tamper) and PGM outputs, discovered from the topics PAI publishes.
- Scene triggers `partition_state_changed`, `alarm_triggered` and `zone_tamper`.
- Scene actions `arm_partition`, `disarm_partition` and `set_output`.
- Dashboard widget `alarm_status`, with arm all / disarm all buttons.
- Configuration action to test the PAI connection.
- Descriptions and texts in English, French, German and Spanish.

### Changed

- Verified the SDK is at its latest version (`@gladysassistant/integration-sdk` 0.16.1).

### Removed

- The template's demo devices, weather driver, scene trigger, action and widget.

[Unreleased]: https://github.com/gboulvin/gladys-paradox-pai/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-paradox-pai/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-paradox-pai/releases/tag/v1.1.0
