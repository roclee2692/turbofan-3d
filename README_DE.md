# Turbofan-3D-Lehrdemo

Eine interaktive Lehrdemo mit React 18, TypeScript und Three.js. Triebwerk und Strömungspfad werden parametrisch im Code erzeugt; externe Modelle oder Texturen sind nicht erforderlich.

> **Geltungsbereich:** Dies ist ein vereinfachtes Lehrmodell für Bauteilbeziehungen, Strömungspfade und N1/N2-Wellenstränge. Es ist kein offizielles CAD-, Zulassungs- oder Konstruktionswerkzeug. Drehzahlen, Stufenzahlen und Temperaturen im Quelltext sind anschaulich oder referenzbezogen.

## Start und Prüfung

Benötigt Node.js 18+ und npm. Das aktuelle Lockfile dokumentiert:

```bash
npm install --registry=https://registry.npmmirror.com
npm run dev      # http://localhost:5188
npm run build    # tsc --noEmit + Vite-Build, Ausgabe in dist/
```

Im Audit liefen `npm ci` und `npm run build` in einer Linux-Cloud-Umgebung erfolgreich. Es gibt keinen CI-Workflow; dies ist kein CI-Ergebnis.

## Lernablauf und Bedienung

Zuerst 1/4- oder 1/2-Schnitt öffnen, dann ein Bauteil auswählen und das Panel lesen. Linkes Ziehen dreht, das Rad zoomt, rechtes Ziehen oder Shift+links verschiebt. Die Werkzeugleiste bietet Beschriftungen, transparentes Gehäuse, Subsystem-/Materialfarben, Rotordrehung, Luftstrom, automatisches Umkreisen und Ansicht zurücksetzen. Das Panel bietet Fokussieren, Isolieren, Zurück/Weiter und anschauliche N1/N2-Schieberegler. Tasten: Pfeil links/rechts wechselt Bauteile, Esc hebt Auswahl/Isolierung auf, R setzt die Ansicht zurück, Leertaste schaltet Rotoren.

## Struktur und Grenzen

Wichtige Dateien liegen unter `src/engine/` und `src/data/parts.ts` (15 Lehrbauteile). Es gibt keinen versionierten Screenshot oder Live-Demo-Link. Ein erfolgreicher Build prüft nicht jede Browser-/WebGL-Interaktion.

## Lizenz

MIT License; siehe [LICENSE](LICENSE).
