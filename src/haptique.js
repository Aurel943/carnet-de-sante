/* Retours haptiques (appli iOS uniquement) : tic en parcourant un graphique, succès, avertissement. */
import {Capacitor} from '@capacitor/core';
import {Haptics,NotificationType,ImpactStyle} from '@capacitor/haptics';

export function buzz(k='sel'){if(!Capacitor.isNativePlatform())return;try{
 if(k==='ok')Haptics.notification({type:NotificationType.Success});
 else if(k==='warn')Haptics.notification({type:NotificationType.Warning});
 else if(k==='light')Haptics.impact({style:ImpactStyle.Light});
 else if(k==='med')Haptics.impact({style:ImpactStyle.Medium});
 else Haptics.selectionChanged()}catch(e){}}
