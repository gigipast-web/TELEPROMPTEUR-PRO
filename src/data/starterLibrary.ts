import { PromptDocument } from '../types';

export const STARTER_LIBRARY: PromptDocument[] = [
  {
    id: 'doc-nuit-etoilee',
    title: 'Les Lumières du Port',
    author: 'Chanson originale · Soirée Karaoké',
    category: 'chanson',
    bpm: 96,
    updatedAt: Date.now() - 1000 * 60 * 60 * 24 * 2,
    content: `[Intro]
Ferme les yeux, écoute le vent qui passe
Sur les vieux quais où s'endorment les bateaux

[Couplet 1]
La ville éteint doucement ses fenêtres
Les réverbères dessinent un chemin d'or
On a gardé le goût des beaux étés
Et nos promesses gravées sur le bord
Le temps s'efface au rythme des marées
Comme une chanson qu'on connaît par cœur

[Refrain]
Oh, laisse briller les lumières du port
Ce soir on chante jusqu'à l'aube encore
Lève ton verre aux instants qui restent
Nos voix s'envolent au-dessus de la mer
Oh, laisse briller les lumières du port
Tout est plus grand quand on rêve plus fort

[Couplet 2]
Sur le grand mur les ombres se balancent
Un air de guitare réchauffe la nuit
Tu souris quand je perds un peu la cadence
On rit plus haut que le bruit de la pluie
Les souvenirs sont des voiles qu'on lance
Vers les matins où tout nous réussit

[Refrain]
Oh, laisse briller les lumières du port
Ce soir on chante jusqu'à l'aube encore
Lève ton verre aux instants qui restent
Nos voix s'envolent au-dessus de la mer
Oh, laisse briller les lumières du port
Tout est plus grand quand on rêve plus fort

[Pont]
Et si demain la route nous sépare
On gardera ce refrain pour boussole
Une mélodie que rien ne peut effacer
Sous le grand ciel où dansent les étoiles

[Refrain Final]
Oh, laisse briller les lumières du port
Ce soir on chante jusqu'à l'aube encore
Ensemble on trace une nouvelle histoire
Le cœur léger dans la douceur du soir`,
  },
  {
    id: 'doc-discours-gala',
    title: 'Discours d’ouverture — Gala Annuel',
    author: 'Direction · Présentation scène',
    category: 'discours',
    updatedAt: Date.now() - 1000 * 60 * 60 * 12,
    content: `[Ouverture]
Bonsoir à toutes et à tous.
Merci d'être venus aussi nombreux ce soir pour célébrer une année remarquable.

[Contexte]
Il y a douze mois, nous nous étions fixé une ambition simple :
travailler avec exigence, rester proches de nos clients et innover sans jamais perdre notre sens du collectif.

Aujourd'hui, en regardant cette salle remplie d'énergie et de visages familiers, je peux vous dire que ce pari est pleinement réussi.

[Remerciements]
Je tiens à saluer chacune des équipes qui ont rendu cette aventure possible.
Celles et ceux qui travaillent sur le terrain chaque matin.
Celles et ceux qui imaginent nos projets de demain, dans la discrétion et la précision.
Et bien sûr, nos partenaires qui nous renouvellent leur confiance année après année.

[Perspectives]
L'année qui s'ouvre devant nous sera celle de l'audace maîtrisée.
Nous allons lancer trois nouveaux programmes majeurs, renforcer nos formations internes et ouvrir de nouveaux espaces de rencontre.

Mais avant de parler de demain, prenons le temps de profiter de cette soirée.

[Conclusion]
Merci pour votre engagement, merci pour votre présence.
Excellente soirée à toutes et à tous !`,
  },
  {
    id: 'doc-animation-soiree',
    title: 'Introduction Blind Test & Karaoké',
    author: 'Animateur · Soirée privée',
    category: 'animation',
    updatedAt: Date.now() - 1000 * 60 * 45,
    content: `[Entrée scène]
Est-ce que tout le monde est bien installé ?
Parfait ! Ce soir, nous allons transformer cette salle en véritable plateau de télévision.

[Règles du jeu]
Nous commençons par trois manches de blind test musical :
Première manche : les grands classiques des années 80 et 90.
Deuxième manche : les génériques de films cultes.
Troisième manche : le défi à la voix, micro ouvert !

Un point pour le titre exact.
Un point supplémentaire pour le nom de l'artiste.
Et un bonus spécial pour la table qui met la meilleure ambiance !

[Transition Karaoké]
Dès que le chronomètre s'arrête, les paroles apparaissent directement sur le grand écran.
Chauffez vos voix, n'hésitez pas à chanter ensemble : le plus important, c'est le plaisir de partager le micro.

[Lancement]
Régie, envoyez le premier extrait...
Et que la meilleure équipe gagne !`,
  },
  {
    id: 'doc-ballade-matin',
    title: 'Un Café sur le Balcon',
    author: 'Chanson acoustique · Tempo calme',
    category: 'chanson',
    bpm: 78,
    updatedAt: Date.now() - 1000 * 60 * 180,
    content: `[Couplet 1]
Le soleil glisse entre les volets blancs
La rue s'éveille sans se presser vraiment
Deux tasses chaudes posées sur la table
Et ce silence qui est si agréable

[Refrain]
Pas besoin d'aller chercher ailleurs
Le bout du monde est juste ici à l'heure
Où le matin dessine nos sourires
On a tout le temps de choisir nos désirs

[Couplet 2]
Le journal attend plié sur la chaise
On fait des plans pour la fin de la semaine
Partir deux jours vers la côte atlantique
Oublier les montres et les téléphones antiques

[Refrain]
Pas besoin d'aller chercher ailleurs
Le bout du monde est juste ici à l'heure
Où le matin dessine nos sourires
On a tout le temps de choisir nos désirs`,
  },
  {
    id: 'doc-accords-guitare',
    title: 'Sur la Route du Sud (Accords)',
    author: 'Guitare & Voix · ChordPro',
    category: 'chanson',
    bpm: 104,
    transpose: 0,
    updatedAt: Date.now() - 1000 * 60 * 15,
    content: `[Couplet 1]
[Am]Le moteur ronronne au [F]lever du jour
[C]La valise est prête pour [G]un long détour
[Am]On laisse derrière le [F]bruit de la gare
[C]Et les rendez-vous [G]toujours en retard

[Refrain]
[F]Roule vers le soleil, [C]ouvre les fenêtres
[G]Chante à pleine voix tout [Am]ce qui nous reste
[F]Un peu de poussière et [C]la mer au loin
[G]C’est notre maison au [Am]bout du chemin

[Couplet 2]
[Am]À chaque village un [F]café en terrasse
[C]Une vieille guitare qui [G]prend de la place
[Am]Des airs qu’on invente à [F]la tombée du soir
[C]Juste quatre accords pour [G]y croire`,
  },
];
