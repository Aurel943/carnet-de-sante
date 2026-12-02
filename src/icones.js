/* Icônes d'Arden : dessinées pour l'appli, dans l'esprit de l'arc (traits arrondis de 2 px sur 24, bouts ronds).
   Une mesure garde la même icône partout : tuile du Résumé, moniteur, titre de carte, fiche, repères sur les courbes.
   Chaque icône a sa couleur (celle de la section ou de la mesure). Le texte reste toujours à côté : les icônes
   sont décoratives (aria-hidden) et ne remplacent jamais un libellé. */
const H='M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z';
export const ICO={
 heart:[`<path d="${H}"/>`,'var(--hrt)'],
 hrv:[`<path d="${H}"/><path d="M7.8 11.2h2l1.2-2.2 2 4.4 1.2-2.2h2"/>`,'var(--mind)'],
 pulse:['<path d="M3 12h4l2-5 3 10 2-5h7"/>','var(--hrt)'],
 recov:[`<path d="${H}"/><path d="M12 8.6v5.4M9.7 11.8 12 14.1l2.3-2.3"/>`,'var(--rec)'],
 lungs:['<path d="M12 4v7M12 11c-2 0-3 1.5-4.5 4S5 20 4 19.5 3.2 14 5 10c1-2.3 2.6-3 3.5-3M12 11c2 0 3 1.5 4.5 4S19 20 20 19.5s.8-5.5-1-9.5c-1-2.3-2.6-3-3.5-3"/>','var(--rec)'],
 drop:['<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>','var(--wat)'],
 thermo:['<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0zM12 10v6.5"/>','var(--str)'],
 moon:['<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>','var(--slp)'],
 wave:['<path d="M3 12c2.2-4.5 4.8-4.5 7 0s4.8 4.5 7 0c.9-1.8 2-2.9 4-3"/>','var(--slp)'],
 layers:['<path d="M12 4 3 9l9 5 9-5zM3 14l9 5 9-5"/>','var(--slp)'],
 flame:['<path d="M12 2.5c.8 3.8 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.8 1.6-4.2 2.4-6 .9 1.3 1.8 1.9 2.9 2.2-.3-2.5-.6-4.6.2-7.2z"/>','var(--eff)'],
 bolt:['<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>','var(--rec)'],
 stress:['<circle cx="12" cy="12" r="8.5"/><path d="M7 12.5h1.8l1.6-3 2.2 5.5 1.6-3H17"/>','var(--str)'],
 steps:['<path d="M8 3.5c1.7 0 2.5 1.8 2.5 4S9.5 11 8 11 5.5 10 5.5 7.5 6.3 3.5 8 3.5zM6 14h4M16 9c1.7 0 2.5 1.8 2.5 4s-1 3.5-2.5 3.5-2.5-1-2.5-3.5S14.3 9 16 9zM14 19.5h4"/>','var(--eff)'],
 scale:['<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M8.6 10a4.6 4.6 0 0 1 6.8 0M12 12.5l1.3-2.6"/>','var(--nut)'],
 tape:['<rect x="3" y="8" width="18" height="8" rx="2.5"/><path d="M7 8v3M11 8v4M15 8v3"/>','var(--trn)'],
 glass:['<path d="M6 4h12l-1.6 15.2a1.5 1.5 0 0 1-1.5 1.3H9.1a1.5 1.5 0 0 1-1.5-1.3zM7 10.5c1.7.9 3.3-.8 5 0s3.3.9 5 0"/>','var(--wat)'],
 wine:['<path d="M8 3h8v4.5a4 4 0 0 1-8 0zM12 11.5V19M8.5 20.5h7"/>','var(--rem)'],
 cup:['<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M9 3.5c-.6 1 .6 2 0 3M12.5 3.5c-.6 1 .6 2 0 3"/>','var(--str)'],
 plate:['<path d="M4 11h16a8 8 0 0 1-16 0zM9 7c0-2 1.5-3 3-3s3 1 3 3"/>','var(--nut)'],
 screen:['<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10.5 18.5h3"/>','var(--mind)'],
 plane:['<path d="M10.5 13.5 4 11l1.5-1.5 7 1 4-4.5c1-1 2.6-1.2 3.2-.6s.4 2.2-.6 3.2l-4.5 4 1 7L14.5 21l-2.5-6.5-3.5 3.3v2.7l-1.5 1-1.2-3.3L2.5 17l1-1.5H6.2z"/>','var(--slp)'],
 dumbbell:['<path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12"/>','var(--trn)'],
 run:['<path d="M13 4a1.5 1.5 0 1 0 0 .1M7 21l3-6 3 2v4M10 15l1-5 4 2 3-1M8 10l3-2"/>','var(--eff)'],
 walk:['<path d="M12.5 4a1.5 1.5 0 1 0 0 .1M9.5 21l2-6 2.5 2.5V21M11.5 15l.7-6.5L9 11v3M12.2 8.5l2.4 3 2.6.6"/>','var(--eff)'],
 bike:['<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l3.5-7h5.5M12 16 9.5 9M18 16l-3-8h-2.5"/>','var(--eff)'],
 swim:['<path d="M3 17.5c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0M7.5 13.5l3.5-5 4 3M16 7a1.5 1.5 0 1 0 0 .1"/>','var(--wat)'],
 yoga:['<path d="M12 4a1.5 1.5 0 1 0 0 .1M4 13l4-1.5 4 1.5 4-1.5 4 1.5M12 13v3M7 20l5-4 5 4"/>','var(--mind)'],
 row:['<path d="M3 17.5c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0M4 13h13l3-3M8 13l3-7"/>','var(--eff)'],
 spark:['<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>','var(--eff)'],
 calendar:['<rect x="4" y="5" width="16" height="15" rx="3.5"/><path d="M4 10h16M9 3v4M15 3v4"/>','var(--trn)'],
 trend:['<path d="M3 18.5c3.2 0 4-6.5 7-6.5s3.6 3.2 6.2 3.2c2.3 0 3-5.1 4.3-8.2"/><circle cx="20.5" cy="7" r="1.6"/>','var(--trn)'],
 clock:['<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>','var(--slp)'],
 zones:['<path d="M5 19v-3M9.5 19v-6M14 19v-9M18.5 19V5"/>','var(--hrt)'],
 load:['<path d="M4.6 17.5a8.5 8.5 0 1 1 14.8 0M12 13.5l3.5-4"/><circle cx="12" cy="13.5" r="1"/>','var(--eff)'],
 trophy:['<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5.5a3 3 0 0 0 2.6 4M16 6h2.5a3 3 0 0 1-2.6 4M12 13v4M8.5 20h7"/>','var(--str)'],
 arc:['<path d="M6.34 17.66A8 8 0 1 1 17.66 17.66"/><circle cx="17.66" cy="17.66" r="1.4"/>','var(--rec)'],
 cross:['<rect x="4" y="4" width="16" height="16" rx="5"/><path d="M12 8.5v7M8.5 12h7"/>','var(--hrt)'],
 check:['<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>','var(--ok)'],
 bulb:['<path d="M9.5 17h5M10.5 20.5h3M12 3.5a5.5 5.5 0 0 0-3.2 10c.5.4.7.9.7 1.5v2h5v-2c0-.6.3-1.1.7-1.5A5.5 5.5 0 0 0 12 3.5z"/>','var(--str)'],
 smile:['<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14a4.5 4.5 0 0 0 7 0M9.5 9.5v.1M14.5 9.5v.1"/>','var(--mind)'],
 body:['<path d="M12 6.2a1.9 1.9 0 1 0 0-.1M5.5 9.5c4.3 1 8.7 1 13 0M12 10.4V15M9.3 21l2.7-6 2.7 6"/>','var(--trn)'],
 wind:['<path d="M3 9h11a3 3 0 1 0-3-3M3 15h14a3 3 0 1 1-3 3M3 12h7"/>','var(--rec)'],
 lock:['<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>','var(--mute)'],
 cloud:['<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.6A3.8 3.8 0 0 1 17 18.5z"/>','var(--slp)'],
 trash:['<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>','var(--bad)'],
 info:['<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.1"/>','var(--mute)'],
 target:['<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12v.1"/>','var(--eff)'],
 list:['<path d="M9 7h11M9 12h11M9 17h11M4.5 7v.1M4.5 12v.1M4.5 17v.1"/>','var(--trn)'],
 note:['<path d="M6 3.5h8.5L18 7v13.5H6zM9 11h6M9 15h6"/>','var(--mute)'],
 sun:['<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>','var(--str)'],
 tag:['<path d="M3.5 12.5v-8h8l9 9-8 8z"/><path d="M8 8v.1"/>','var(--mute)'],
 /* familles d'aliments : la vignette d'un aliment sans photo (feuille Repas, repas notés) */
 f_fruit:['<path d="M12 7.5c-1.6-1-5.5-1.3-6.6 2.4-1 3.4 1.2 8.6 3.8 9.6 1.1.4 1.9-.4 2.8-.4s1.7.8 2.8.4c2.6-1 4.8-6.2 3.8-9.6C17.5 6.2 13.6 6.5 12 7.5zM12 7.5c0-2 .8-3.3 2.5-4"/>','var(--hrt)'],
 f_veg:['<path d="M5 19c0-8 5-13.5 14-14-.5 9-6 14-14 14zM5 19l7.5-7.5"/>','var(--nut)'],
 f_meat:['<path d="M9.6 14.4A5.5 5.5 0 1 1 17 6.2a5.5 5.5 0 0 1-2.4 9.3c-1.6.4-2.7 1-3.5 2"/><path d="M9.6 14.4c-.9.8-1.5 1.9-2 3.5M7.6 17.9a1.7 1.7 0 1 0-1.4 2.4 1.7 1.7 0 1 0 2.4-1.4M11.1 17.5a1.7 1.7 0 1 0-1.4 2.4"/>','var(--eff)'],
 f_fish:['<path d="M3.5 12c2.4-3.4 5.6-5 8.6-5 3.4 0 5.8 2 7.2 5-1.4 3-3.8 5-7.2 5-3 0-6.2-1.6-8.6-5zM19.3 12l2.2-3v6zM8 11v.1"/>','var(--rec)'],
 f_egg:['<path d="M12 3.5c3.2 0 6 5 6 9.5a6 6 0 0 1-12 0c0-4.5 2.8-9.5 6-9.5z"/>','var(--trn)'],
 f_dairy:['<path d="M8 8.5 9.5 4h5L16 8.5V20H8zM8 8.5h8M10.5 13h3"/>','var(--slp)'],
 f_grain:['<path d="M12 21V8.5M12 12.5c-2.4 0-4-1.6-4-4 2.4 0 4 1.6 4 4zm0 0c2.4 0 4-1.6 4-4-2.4 0-4 1.6-4 4zM12 17c-2.4 0-4-1.6-4-4 2.4 0 4 1.6 4 4zm0 0c2.4 0 4-1.6 4-4-2.4 0-4 1.6-4 4zM12 8.5c-1.3-1.1-1.3-3.2 0-5 1.3 1.8 1.3 3.9 0 5z"/>','var(--str)'],
 f_sweet:['<circle cx="12" cy="12" r="8.5"/><path d="M9 9v.1M14.5 9.5v.1M9.5 14.5v.1M15 14.5v.1M12 12v.1"/>','var(--mind)'],
 f_nut:['<path d="M5 10.5h14c0 5-3 9-7 9.5-4-.5-7-4.5-7-9.5zM5 10.5c0-3 3-5 7-5s7 2 7 5M12 5.5V3"/>','var(--str)'],
 f_drink:['<path d="M10 3h4v3l1.5 2.5V20a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V8.5L10 6zM8.5 12.5h7"/>','var(--wat)'],
 f_fat:['<path d="M12 3.5s5.5 6 5.5 10a5.5 5.5 0 0 1-11 0c0-4 5.5-10 5.5-10zM9.5 14a2.5 2.5 0 0 0 2.5 2.5"/>','var(--str)'],
 /* états : coche, flèches, attention (dessinés pour une pastille pleine) */
 ok:['<path d="M7.5 12.5l3 3 6-6.5"/>','var(--ok)'],
 up:['<path d="M12 17V7M7.5 11.5 12 7l4.5 4.5"/>','var(--trn)'],
 dn:['<path d="M12 7v10M7.5 12.5 12 17l4.5-4.5"/>','var(--trn)'],
 warn:['<path d="M12 7v6M12 16.6v.1"/>','var(--str)'],
 go:['<path d="M6 12h12M13 7l5 5-5 5"/>','var(--ink)'],
 mid:['<path d="M8 12h8"/>','var(--str)'],
};
/** Une icône en ligne, à la taille du texte (classe `ic`). */
export const ico=(k,cls='ic')=>ICO[k]?`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICO[k][0]}</svg>`:'';
export const icoCol=k=>(ICO[k]||[])[1]||'var(--mute)';
/** Pastille : l'icône sur une petite tuile teintée de sa couleur (titres de cartes, lignes de liste). */
export const pill=(k,col)=>ICO[k]?`<span class="hi" style="--c:${col||icoCol(k)}" aria-hidden="true">${ico(k,'')}</span>`:'';
/** État en symbole : coche (dans la normale), flèche (plus haut / plus bas), attention ; dans une pastille pleine. */
export const stIco=k=>ICO[k]?`<svg class="sti ${k}" viewBox="0 0 24 24" aria-hidden="true">${ICO[k][0]}</svg>`:'';

/* La bonne icône d'après un titre ou un libellé (titres de cartes, composantes des scores, moniteur, bilan santé). L'ordre compte. */
const BY=[
 [/récupération cardiaque|^récupération$/i,'recov'],[/VFC|variabilit/i,'hrv'],[/baisse de FC/i,'moon'],[/FC (au |de )?repos/i,'heart'],
 [/FC nocturne|FC la plus basse|FC moyenne|fréquence cardiaque|FC max|^FC\b/i,'pulse'],[/zones? cardiaque/i,'zones'],
 [/moniteur|signes vitaux|bilan santé/i,'cross'],[/check-in|ressenti/i,'smile'],[/respirat/i,'lungs'],[/SpO|saturation|oxygène/i,'drop'],[/températ/i,'thermo'],
 [/stress/i,'stress'],[/VO2/i,'wind'],[/âge de forme/i,'arc'],
 [/phases|récupératrice|profond|paradoxal/i,'layers'],[/régularit|horaires|endormissement|chronologie|historique/i,'clock'],[/continuité/i,'wave'],[/réveils/i,'moon'],
 [/nuit|sommeil|durée/i,'moon'],[/efficacit/i,'target'],[/dépense|besoins caloriques|calories/i,'flame'],[/énergie/i,'bolt'],[/charge/i,'load'],
 [/journal d'entraînement|exercices/i,'list'],[/volume|muscu|force|tonnage|séries/i,'dumbbell'],[/records?/i,'trophy'],
 [/semaine|derniers jours|à venir|calendrier/i,'calendar'],[/activit|pas\b|marche/i,'steps'],
 [/nutrition|protéines|repas/i,'plate'],[/hydrat|eau\b/i,'glass'],[/poids/i,'scale'],[/mensurations|tour de taille/i,'tape'],[/masse grasse|corps|IMC/i,'body'],
 [/bien-être|humeur|comment tu te sens/i,'smile'],[/ce qui joue/i,'arc'],[/étiquettes/i,'tag'],[/rigueur/i,'check'],[/disent tes données|corrélation/i,'bulb'],[/tendances|par rapport|évolution/i,'trend'],
 [/ta journée/i,'sun'],[/apple santé/i,'heart'],[/restent chez toi|tes données/i,'lock'],[/sauvegarde/i,'cloud'],[/effacer/i,'trash'],[/à propos/i,'info'],
 [/objectif/i,'target'],[/dossier|médical|médecin|ajouter au dossier/i,'cross'],[/note/i,'note'],[/allure|distance/i,'run'],
];
export const icFor=t=>{const s=String(t||'');for(const [r,k] of BY)if(r.test(s))return k;return null};

/* Sport : d'après le type d'entraînement d'Apple Santé ou le nom du sport noté dans Arden */
export const sportIc=(ty,name='')=>{const s=ty+' '+name;
 return /Strength|Core|Muscu|Renfo|Gainage|Haltéro|CrossTraining|Cross/i.test(s)?'dumbbell':/Running|Course|Trail/i.test(s)?'run':/Walking|Hiking|Marche|Randonnée/i.test(s)?'walk':
  /Cycling|Vélo|Spinning/i.test(s)?'bike':/Swimming|Natation/i.test(s)?'swim':/Yoga|Pilates|Stretching|Étirements|Mobilité|Mind/i.test(s)?'yoga':/Rowing|Rameur|Aviron|Kayak/i.test(s)?'row':
  /HIIT|HighIntensity|Fractionné/i.test(s)?'bolt':'spark'};

/* Étiquettes du check-in : leur icône sur les courbes */
export const tagIc=t=>/alcool/i.test(t)?'wine':/malade|fièvre/i.test(t)?'thermo':/caf[ée]/i.test(t)?'cup':/écran/i.test(t)?'screen':/repas/i.test(t)?'plate':/voyage/i.test(t)?'plane':/journée|travail/i.test(t)?'sun':'tag';
