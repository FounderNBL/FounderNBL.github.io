// My Pulse existing Nova access card. Imported only by exact paired host overlay.
import {mountPulseNovaResident} from "./my-pulse-nova-resident.mjs";
const host=document.querySelector("#myPulseNovaResident[data-nbl-nova-resident='held']");
if(host&&document.querySelector("#myPulseBeansPermTitle")?.textContent?.trim()==="Nova access")mountPulseNovaResident(host);
