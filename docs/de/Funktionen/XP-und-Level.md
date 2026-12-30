# XP, Level und Titel

Stufe 1. Die Spielregeln stammen weitgehend aus dem Obsidian-Plugin:

- Level-Schwellen des Charakters: Stufe N kostet 500 × F(N) XP mehr als die vorige, mit den Fibonacci-Zahlen F = 1, 2, 3, 5, 8, 13, 21, 34 … Jede Stufe kostet also etwa das 1,6-Fache der vorigen. Gesamt-XP je Stufe: 500, 1.500, 3.000, 5.500, 9.500, 16.000, 26.500, 43.500 (Meister). Das Plugin verwendete 500 × N!; damit wäre schon der Meister bei fleißiger Nutzung (2.500 XP pro Woche) erst nach über 170 Jahren erreicht. Mit Fibonacci sind es bei diesem Tempo gut 17 Wochen bis zum Meister, etwa ein Jahr bis zum 2. Dan (Stufe 10) und knapp zehn Jahre bis Stufe 15. Die Dan-Grade werden bewusst immer seltener: Nicht jeder wird Meister.
- Level-Schwellen der Attribute: linear, jede Stufe kostet 500 XP (Schwellen 500, 1000, 1500 …). Abweichend vom Plugin, das für Attribute 100 × N! verwendete. Bei 500 XP pro Woche und Attribut ist Stufe 10 nach 10 Wochen erreicht.
- XP je Erledigung: fest nach Schwierigkeit für Quests (auch Quests einer Kampagne); Kampagnen selbst geben keine XP. Rituale erhalten einen Streak-Bonus (Formel aus dem Plugin): XP je Ausführung = Basis-XP × min(1 + √Streak × 0,1; 2,0), gerundet. Basis-XP für Rituale: Trivial 5, Leicht 10, Normal 20, Schwer 35, Legendär 50. Der Bonus steigt anfangs spürbar, flacht ab und erreicht ab 100 aufeinanderfolgenden Erledigungen die Obergrenze (doppelte Basis-XP). Weil der Faktor mit dem Streak steigt, bringt ein langer Streak immer mehr als zwei kürzere mit derselben Gesamtlänge.
- Titel: Starter (0), Trainee, Rookie, Adept, Gefährte, Kämpfer, Veteran, Experte, Meister (8), danach Dan-Grade

Die Titel erscheinen in der Form, die zur [Anrede](Anrede.md) passt. Wie XP auf
[Attribute](Attribute.md) verteilt werden und wann ein Attribut gesperrt ist, steht dort.
