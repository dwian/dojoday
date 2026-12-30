# Belohnungen

Erste Veröffentlichung.

Belohnungen wählt man selbst, etwa „Kinoabend“ oder „neues Buch“. Die App sagt, wann man sie sich
verdient hat; einlösen muss man sie selbst.

## Eine Belohnung

- Titel.
- Ziel und Bedingung:
  - **Charakter:** erreicht eine bestimmte Stufe.
  - **[Attribut](Attribute.md):** erreicht eine bestimmte Stufe.
  - **[Kampagne](Kampagnen.md):** ist abgeschlossen.
- Einmalig oder wiederkehrend (Charakter und Attribut): „alle N Stufen“. Weil höhere Stufen mehr XP
  brauchen, kommen wiederkehrende Belohnungen mit der Zeit seltener.
- Belohnungen kosten nichts. XP bleiben Fortschritt und werden keine Währung (zur Alternative siehe
  [Belohnungen mit ausgegebenen XP](../../Ideen.md#belohnungen-mit-ausgegebenen-xp)).

## Ablauf

- Ist die Bedingung erfüllt, ist die Belohnung **bereit**, auch wenn sie das beim Anlegen schon
  ist.
- **Einlösen** ist ein eigener Schritt mit dem Knopf „Eingelöst“. Eine wiederkehrende Belohnung ist
  danach bis zur nächsten Schwelle gesperrt. Übersprungene Schwellen bleiben offen: Wer von Stufe 3
  auf 5 springt, kann eine Belohnung „alle 1 Stufe“ zweimal einlösen.
- Gelöschte Belohnungen kommen in den Papierkorb. Das [Zurücksetzen](Zuruecksetzen.md) behält die
  Belohnungen, ihre Einlösungen beginnen von vorn.
- Belohnungen eines Attributs sind gesperrt, solange das Attribut gesperrt ist (fünf Stufen vor dem
  niedrigsten). Belohnungen anderer Ziele betrifft das nicht.

## Oberfläche

- Eigene Seite „Belohnungen“, erreichbar über die Charakterkarte: Anlegen, Bearbeiten, Löschen und
  der Stand je Belohnung (bereit, noch N Stufen, eingelöst).
- Alle Belohnungen, auch die der Kampagnen, werden in diesem einen Dialog angelegt. Das
  Kampagnenformular hat kein eigenes Feld mehr dafür. Beim Aktivsetzen einer Kampagne öffnet sich
  der Dialog mit der Kampagne vorbelegt; eine Belohnung ist dort möglich, aber nicht Pflicht.
- Bereite Belohnungen zeigt nur der Pokal: auf der Charakterkarte mit der Zahl, auf
  [Heute](Heute.md) oben rechts. Einen eigenen Hinweis auf der Hauptseite gibt es nicht.

## Sperre durch versäumte Lagerfeuer

- Ein Lagerfeuer ([Supervision](Heute.md#überfällige-einträge)) gilt als **erledigt**, wenn am
  Ende seines Zeitraums keine Quest mehr überfällig ist, sonst als **versäumt**.
- Drei versäumte Lagerfeuer **in Folge** sperren die Seite „Belohnungen“: Sie ist ausgegraut,
  ausnahmslos mit allen Belohnungen, und darüber liegt der Hinweis, dass erst eine Rast am
  Lagerfeuer nötig ist. Die Zahl am Pokal und der Pokal auf Heute entfallen,
  solange die Sperre gilt.
- Ein erledigtes Lagerfeuer hebt die Sperre auf. Das geht auch außerhalb der Zeiten über „Jetzt
  durchsehen“: Sobald nichts mehr überfällig ist, gilt das Lagerfeuer als erledigt.
- Wer „Immer anzeigen“ gewählt hat, hat keine Lagerfeuer und kann nicht gesperrt werden.
- Die Zeiten der Lagerfeuer und die Wahl zwischen „Immer anzeigen“ und „Nur am Lagerfeuer“ werden
  abgeglichen und gelten auf allen Geräten (Feld `overdue` im Profil; frühere Einstellungen aus dem
  localStorage übernimmt die App beim ersten Start einmal). Gezählt werden nur Zeiträume seit dem
  Einschalten der Lagerfeuer; wer auf „Immer anzeigen“ und zurück wechselt, beginnt neu. Ob ein Lagerfeuer
  erledigt war, wird aus den Ereignissen berechnet: Stand der Quests am Ende des Zeitraums. Auch
  ein Lagerfeuer von Hand braucht kein eigenes Ereignis: Überfällige verschwinden nur durch
  Ereignisse (erledigt, neu geplant, gelöscht), der Zeitpunkt steht also fest. So kommen alle
  Geräte zum selben Ergebnis.

## Technik

- Ereignisse `reward.created`, `reward.updated`, `reward.deleted`, `reward.claimed`; neue
  Schemaversion.
- Ob eine Belohnung bereit ist, wird wie XP aus den Ereignissen berechnet.
- Die bisherige Belohnung einer Kampagne (Freitext, `campaign.rewardClaimed`) wird verworfen; es
  gibt noch keine Nutzerdaten, die erhalten bleiben müssten.
