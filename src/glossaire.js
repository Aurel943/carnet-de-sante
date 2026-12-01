/* Mini-lexique : une phrase simple pour chaque terme technique visible. Le « ? » se pose tout seul (glossify, dans main.js) : il suffit d'ajouter le terme ici. */

export const GLOSS=[
 ['sdnn',/\b(SDNN|RMSSD)\b/,'SDNN et RMSSD','Deux façons de calculer la VFC. SDNN, celle d\'Apple : l\'écart entre les intervalles de battements. RMSSD : la variation d\'un battement au suivant, la mesure la plus utilisée pour la récupération.'],
 ['vfc',/\bVFC\b/,'VFC','Variabilité de la fréquence cardiaque : les petites variations de temps entre deux battements. Plus elle est haute par rapport à ta normale, mieux ton corps a récupéré. C\'est son évolution qui compte, pas le chiffre brut.'],
 ['dip',/Baisse de FC/i,'Baisse de FC nocturne','De combien ton cœur ralentit la nuit par rapport à la journée. Une baisse de 10 à 20 % est habituelle ; elle diminue après un repas tardif, de l\'alcool ou un entraînement le soir.'],
 ['rhr',/FC (au |de )?repos/i,'FC au repos','Ton cœur au calme, mesuré par la montre quand tu ne bouges pas depuis un moment. Plus basse, c\'est en général le signe d\'un cœur entraîné ; une hausse de plusieurs jours peut signaler fatigue ou maladie.'],
 ['spo2',/SpO₂|Saturation en oxygène/i,'SpO₂','Saturation en oxygène : la part d\'oxygène transportée par ton sang. Entre 95 et 100 % est normal ; elle baisse un peu la nuit.'],
 ['rr',/Fréquence respiratoire/i,'Fréquence respiratoire','Tes respirations par minute pendant le sommeil. Elle varie très peu d\'une nuit à l\'autre : une hausse nette peut précéder une infection.'],
 ['tp',/Température au poignet/i,'Température au poignet','La température de ta peau au poignet pendant la nuit, mesurée par la montre. Elle est plus basse que celle de ton corps (vers 37 °C) et varie d\'une personne à l\'autre : c\'est surtout son écart à ta normale qui compte. Une hausse de plus de 0,5 °C peut accompagner une infection, l\'alcool ou une chambre chaude.'],
 ['rem',/Paradoxal/i,'Sommeil paradoxal (REM)','Le sommeil des rêves. Il aide la mémoire et l\'humeur, et se concentre en fin de nuit : se coucher tard ou se lever tôt le raccourcit.'],
 ['deep',/\bProfond\b/,'Sommeil profond','Le plus réparateur pour le corps, surtout en début de nuit. C\'est là que le corps récupère des efforts.'],
 ['core',/\bLéger\b/,'Sommeil léger','La phase la plus longue de la nuit, entre l\'éveil et le sommeil profond. Elle compte aussi pour la récupération.'],
 ['1rm',/\b1RM\b/,'1RM','La charge maximale que tu pourrais soulever une seule fois. Arden l\'estime à partir de tes séries (formule d\'Epley), sans que tu aies à la tenter.'],
 ['agef',/âge de forme/i,'Âge de forme','L\'âge que « fait » ton corps d\'après ton souffle (VO2 max), ton cœur, ton corps et ton mode de vie, comparés aux personnes du même sexe. Une estimation, pas un diagnostic : elle bouge avec l\'entraînement.'],
 ['hrr',/récupération cardiaque/i,'Récupération cardiaque','De combien de battements ton cœur ralentit dans la minute qui suit un effort. Plus il ralentit vite, mieux il est entraîné : sous 12 battements, c\'est lent.'],
 ['vo2',/VO2 ?max/i,'VO2 max','La quantité maximale d\'oxygène que ton corps peut utiliser pendant l\'effort, l\'un des meilleurs repères de la forme cardio. Elle progresse avec l\'endurance et le fractionné.'],
 ['zones',/Zones cardiaques/i,'Zones cardiaques','Cinq plages de fréquence cardiaque, de la zone 1 (très facile) à la zone 5 (effort maximal), calculées à partir de ta FC maximale.'],
 ['load',/Charge d'entraînement/i,'Charge d\'entraînement','Tes efforts des 7 derniers jours comparés à ceux dont tu as l\'habitude (28 jours). Augmenter trop vite fait grimper le risque de blessure.'],
 ['ton',/\bTonnage\b/i,'Tonnage','Le poids total soulevé : charge × répétitions, additionné sur toutes tes séries.'],
 ['stz',/Stress estimé/i,'Stress estimé','Calculé à partir de ta fréquence cardiaque et de ta VFC dans la journée, hors efforts physiques. Il mesure la tension du corps, pas ce que tu ressens.'],
 ['bmr',/Métabolisme de base/i,'Métabolisme de base','L\'énergie que ton corps dépense au repos, juste pour fonctionner : 60 à 70 % de la dépense d\'une journée.'],
 ['pace',/^Allure$/,'Allure','Le temps que tu mets pour parcourir un kilomètre, en minutes et secondes : 5:30 /km, c\'est 5 minutes 30 par kilomètre. Plus il est court, plus tu vas vite.'],
 ['fc',/\bFC\b/,'FC','Fréquence cardiaque : le nombre de battements de ton cœur par minute.'],
 ['nutriscore',/Nutri-Score/,'Nutri-Score','Une note de A à E affichée sur les emballages, calculée pour 100 g : elle compare les produits d\'un même rayon (sucres, sel, graisses saturées d\'un côté ; fibres, protéines, fruits et légumes de l\'autre). Elle ne dit pas tout d\'un aliment ni d\'un repas.'],
];
export const GLSEL='.pk-ns>span,.panel>h2,.ph>h2,.mr .nl,.lg>span,.cr>span:first-child,.cpt>span:first-child,.nf>span,.mkr .t2>span:first-child,.kpis span,th,.eyebrow,#wdet .stat>span,#wdet .ms-sec';
