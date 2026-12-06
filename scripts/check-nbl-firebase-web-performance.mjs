import {tests} from "../assets/js/nbl-firebase-performance.mjs";
console.log(JSON.stringify({offlineChecksPassed:await tests(),liveTelemetry:"UNVERIFIED"}));
