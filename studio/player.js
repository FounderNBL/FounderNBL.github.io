import {musicTime as fmt,musicMatches,queueForSelection,stepMusicQueue,nextRepeat,releaseFacts,normalizeWebLists} from "./nbl-music-playback-core.mjs";
import {mountMusicInsights} from "./nbl-music-insights.mjs";
import {musicAssetKey,requestMusicDownload} from "./nbl-music-member-download.mjs";
(() => {
  const tracks = Array.isArray(window.NBL_TRACKS) ? window.NBL_TRACKS : [];
  const $ = (id) => document.getElementById(id);
  const audio = $("audio");
  const video = $("trackVideo");
  const cover = $("coverArt");
  const stage = $("visualStage");
  const canvas = $("visualizer");
  const ctx = canvas.getContext("2d");
  const play = $("playButton");
  const prev = $("prevButton");
  const next = $("nextButton");
  const seek = $("seek");
  const volume = $("volume");
  const currentTime = $("currentTime");
  const duration = $("duration");
  const title = $("trackTitle");
  const artist = $("trackArtist");
  const nowLabel = $("nowLabel");
  const notice = $("previewNotice");
  const purchase = $("purchaseButton");
  const download = $("downloadButton");
  const details = $("trackDetails");
  const detailsButton = $("detailsButton");
  const detailsDescription = $("trackDetailsDescription");
  const trackFacts = $("trackFacts");
  const trackList = $("trackList");

  function showDetails(track) {
    trackFacts.replaceChildren();
    detailsDescription.textContent=track.description||"NBL Music Productions release.";
    for(const [label,value] of releaseFacts(track)){
      const dt=document.createElement("dt"),dd=document.createElement("dd");
      dt.textContent=label;
      dd.textContent=value;
      trackFacts.append(dt,dd);
    }
    // Keep credits available without forcing the listener away from playback.
  }
  detailsButton.addEventListener("click",()=>{
    details.hidden=!details.hidden;
    detailsButton.setAttribute("aria-expanded",String(!details.hidden));
  });

  let index = 0;
  let previewEnded = false;
  let audioContext = null;
  let analyser = null;
  let sourceNode = null;
  let data = null;
  let raf = null;
  let repeat="off",shuffle=false,queue=[],baseQueue=[],intent=0,downloadEpoch=0;
  const query=$("musicSearch"),listFilter=$("playlistFilter"),favorite=$("favoriteButton"),queuePanel=$("queuePanel"),queueList=$("queueList");
  const allIds=tracks.map(t=>t.id);
  const insights=mountMusicInsights({audio,catalogIds:allIds});
  const storageKey="nbl-music-playlists-v1";
  let lists=normalizeWebLists(null,allIds);
  try{lists=normalizeWebLists(JSON.parse(localStorage.getItem(storageKey)||"null"),allIds);}catch{}
  const selectedList=()=>lists.find(p=>p.id===listFilter.value);
  const chosenIds=()=>{const selected=selectedList();return tracks.filter(t=>(!selected||selected.trackIds.includes(t.id))&&musicMatches(t,query.value)).map(t=>t.id);};
  function saveLists(){try{localStorage.setItem(storageKey,JSON.stringify(lists));}catch{notice.textContent="Browser storage unavailable; playlists are temporary.";}}
  function renderLists(){const previous=listFilter.value;listFilter.replaceChildren(new Option("All releases","all"),...lists.map(p=>new Option(p.name,p.id)));listFilter.value=lists.some(p=>p.id===previous)?previous:"all";const target=$("saveTarget"),prior=target.value;target.replaceChildren(...lists.map(p=>new Option(p.name,p.id)));target.value=lists.some(p=>p.id===prior)?prior:"favorites";}
  function toggleSaved(id,listId){const p=lists.find(x=>x.id===listId);if(!p||!allIds.includes(id))return;p.trackIds=p.trackIds.includes(id)?p.trackIds.filter(x=>x!==id):[...p.trackIds,id];saveLists();renderList();setActiveRow();}
  function updateFavorite(){const isSaved=lists.find(p=>p.id==="favorites")?.trackIds.includes(tracks[index]?.id)||false;favorite.textContent=isSaved?"♥ Favorited":"♡ Favorite";favorite.setAttribute("aria-pressed",String(isSaved));}
  function updateQueue(){queueList.replaceChildren();const id=tracks[index]?.id;const next=queue.slice(Math.max(0,queue.indexOf(id)+1));for(const songId of next){const t=tracks.find(x=>x.id===songId);if(!t)continue;const b=document.createElement("button");b.type="button";b.textContent=t.title+" · "+t.artist;b.addEventListener("click",()=>load(tracks.indexOf(t),true,true));queueList.append(b);}if(!next.length){const p=document.createElement("p");p.textContent=repeat==="all"?"Queue repeats":"End of queue";queueList.append(p);}}


  function ensureAudioGraph() {
    if (audioContext) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    audioContext = new AudioCtx();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.78;
    sourceNode = audioContext.createMediaElementSource(audio);
    sourceNode.connect(analyser);
    analyser.connect(audioContext.destination);
    data = new Uint8Array(analyser.frequencyBinCount);
  }

  function resizeCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(stage.clientWidth * ratio);
    canvas.height = Math.floor(stage.clientHeight * ratio);
    canvas.style.width = `${stage.clientWidth}px`;
    canvas.style.height = `${stage.clientHeight}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function drawMotion() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    ctx.clearRect(0, 0, w, h);

    const g = ctx.createRadialGradient(w * 0.5, h * 0.44, 5, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
    g.addColorStop(0, "rgba(214,161,75,.20)");
    g.addColorStop(.38, "rgba(7,20,33,.52)");
    g.addColorStop(1, "rgba(2,6,11,.98)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    let energy = 0.18;
    if (analyser && data) {
      analyser.getByteFrequencyData(data);
      let total = 0;
      for (const v of data) total += v;
      energy = Math.max(.12, total / data.length / 255);
    }

    const bars = 42;
    const gap = 5;
    const bw = Math.max(3, (w - gap * (bars - 1)) / bars);
    for (let i = 0; i < bars; i++) {
      const sample = data ? data[Math.floor((i / bars) * data.length)] / 255 : (Math.sin(Date.now() / 500 + i * .48) + 1) / 4;
      const height = Math.max(8, sample * h * .34 + energy * 18);
      const x = i * (bw + gap);
      const y = h * .58 - height / 2;
      const grad = ctx.createLinearGradient(0, y, 0, y + height);
      grad.addColorStop(0, "rgba(240,197,111,.95)");
      grad.addColorStop(1, "rgba(111,71,24,.16)");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, bw, height);
    }

    const pulse = 90 + energy * 160;
    ctx.beginPath();
    ctx.arc(w * .5, h * .42, pulse, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(240,197,111,${.08 + energy * .25})`;
    ctx.lineWidth = 2;
    ctx.stroke();

    raf = audio.paused||document.hidden||window.matchMedia("(prefers-reduced-motion: reduce)").matches?null:requestAnimationFrame(drawMotion);
  }

  function syncVideo() {
    if (!video.src || video.hidden) return;
    if (Math.abs(video.currentTime - audio.currentTime) > .35) video.currentTime = audio.currentTime;
  }

  function renderList() {
    trackList.replaceChildren();
    const ids=chosenIds();
    tracks.forEach((track, i) => {
      if(!ids.includes(track.id))return;
      const row=document.createElement("div");row.className="track-list-entry";
      const button=document.createElement("button");button.type="button";button.className="track-row";button.dataset.trackId=track.id;
      const img=document.createElement("img");img.src=track.cover||"../assets/brand/NBL-Studios.png";img.alt="";
      const meta=document.createElement("span");meta.className="track-meta";const strong=document.createElement("strong");strong.textContent=track.title;const sub=document.createElement("span");sub.textContent=track.artist;meta.append(strong,sub);
      const badge=document.createElement("span");badge.className="track-badge";badge.textContent=track.badge||"NBL";
      button.append(img,meta,badge);button.addEventListener("click",()=>{baseQueue=ids;load(i,true);});
      const save=document.createElement("button");save.type="button";save.className="track-save";const p=lists.find(x=>x.id===$("saveTarget").value)||lists.find(x=>x.id==="favorites");const saved=p.trackIds.includes(track.id);save.textContent=saved?"✓":"＋";save.setAttribute("aria-label",(saved?"Remove from ":"Save to ")+p.name+": "+track.title);save.addEventListener("click",()=>toggleSaved(track.id,p.id));row.append(button,save);trackList.append(row);
    });
    if(!ids.length){const p=document.createElement("p");p.textContent="No matching songs.";trackList.append(p);}
    setActiveRow();
  }

  function setActiveRow() {
    trackList.querySelectorAll(".track-row").forEach(node=>{const yes=node.dataset.trackId===tracks[index]?.id;node.classList.toggle("active",yes);node.setAttribute("aria-current",yes?"true":"false");});
    updateFavorite();updateQueue();
  }

  function load(i, autoplay = false, preserveQueue = false) {
    if (!tracks.length) return;
    ++intent;++downloadEpoch;
    index = (i + tracks.length) % tracks.length;
    const track = tracks[index];
    insights.reset(track.id);
    if(!preserveQueue)queue=queueForSelection(baseQueue.length?baseQueue:allIds,track.id,shuffle);
    previewEnded = false;
    audio.pause();
    video.pause();
    audio.src = track.audio || "";
    cover.src = track.cover || "../assets/brand/NBL-Studios.png";
    title.textContent = track.title || "Untitled";
    artist.textContent = track.artist || "New Beansland";
    nowLabel.textContent = track.badge ? `NOW PLAYING • ${track.badge}` : "NOW PLAYING";
    notice.textContent = track.previewDurationSeconds===45 ? "45-second preview" : track.previewSeconds ? `${track.previewSeconds}-second preview` : "";

    if (track.video) {
      video.src = track.video;
      video.hidden = false;
      stage.classList.add("video-active");
    } else {
      video.removeAttribute("src");
      video.load();
      video.hidden = true;
      stage.classList.remove("video-active");
    }

    // No public download or purchase link. Separate paid entitlement delivery must be verified before it opens.
    purchase.hidden=true;
    purchase.removeAttribute("href");
    download.disabled=true;
    download.textContent="Paid downloads · not open yet";
    if(musicAssetKey(track)){download.disabled=false;download.textContent="Paid member download";}
    download.setAttribute("aria-disabled",String(download.disabled));
    download.removeAttribute("href");
    download.removeAttribute("download");
    showDetails(track);

    setActiveRow();
    seek.value = 0;
    currentTime.textContent = "0:00";
    duration.textContent = "0:00";
    play.textContent = "▶";play.setAttribute("aria-label","Play");
    if("mediaSession" in navigator&&typeof MediaMetadata!=="undefined"){try{navigator.mediaSession.metadata=new MediaMetadata({title:track.title,artist:track.artist,album:track.album||"NBL Music Productions",artwork:track.cover?[{src:new URL(track.cover,location.href).href}]:[]});}catch{}}

    if (!track.audio) {
      notice.textContent = "Audio file not attached yet";
      return;
    }
    audio.load();
    if (autoplay) startPlayback();
  }

  let downloadBusy=false;
  download.addEventListener("click",async()=>{
    const track=tracks[index],bridge=window.NBLAccountBridge,epoch=downloadEpoch;
    if(downloadBusy||!musicAssetKey(track))return;
    if(!bridge){notice.textContent="NBL account connection unavailable.";return;}
    downloadBusy=true;download.disabled=true;download.setAttribute("aria-disabled","true");
    try{
      const href=await requestMusicDownload({track,getClerk:()=>bridge.getClerk(),getToken:()=>bridge.getToken(),isCurrent:()=>downloadEpoch===epoch&&tracks[index]?.id===track.id});
      if(downloadEpoch!==epoch||tracks[index]?.id!==track.id)return;
      const link=document.createElement("a");link.href=href;link.rel="noopener noreferrer";link.download="";link.hidden=true;
      document.body.append(link);try{link.click();}finally{link.remove();}
      notice.textContent="Protected download requested.";
    }catch(error){if(downloadEpoch===epoch&&tracks[index]?.id===track.id)notice.textContent=error.message;}
    finally{downloadBusy=false;download.disabled=!musicAssetKey(tracks[index]);download.setAttribute("aria-disabled",String(download.disabled));}
  });
  async function startPlayback() {
    const track = tracks[index];
    if (!track?.audio || previewEnded) return;
    const request=++intent;
    insights.replayIfEnded();
    try {
      if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches){ensureAudioGraph();if(audioContext?.state==="suspended")await audioContext.resume();}
      if(request!==intent)return;
      if(audio.error)audio.load();
      await audio.play();
      if(request!==intent)return;
      if (!video.hidden) {
        video.currentTime = audio.currentTime;
        video.play().catch(() => {});
      }
      play.textContent = "❚❚";play.setAttribute("aria-label","Pause");
      if(!raf&&!document.hidden&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)drawMotion();
    } catch (error) {
      if(request===intent)notice.textContent="Playback unavailable. Press Play to retry.";
    }
  }

  function pausePlayback() {
    ++intent;audio.pause();
    video.pause();
    play.textContent = "▶";play.setAttribute("aria-label","Play");
    if(raf){cancelAnimationFrame(raf);raf=null;}
  }
  function advance(auto=false,back=false){const id=tracks[index]?.id;const nextId=stepMusicQueue(queue,id,{repeat,back,auto});if(!nextId){pausePlayback();notice.textContent="Queue complete";return;}if(nextId===id){audio.currentTime=0;startPlayback();return;}load(tracks.findIndex(t=>t.id===nextId),true,true);}

  play.addEventListener("click", () => audio.paused ? startPlayback() : pausePlayback());
  prev.addEventListener("click", () => advance(false,true));
  next.addEventListener("click", () => advance());
  $("shuffleButton").addEventListener("click",e=>{shuffle=!shuffle;e.currentTarget.setAttribute("aria-pressed",String(shuffle));queue=queueForSelection(baseQueue.length?baseQueue:allIds,tracks[index]?.id,shuffle);updateQueue();});
  $("repeatButton").addEventListener("click",e=>{repeat=nextRepeat(repeat);e.currentTarget.textContent="Repeat: "+repeat;e.currentTarget.setAttribute("aria-label","Repeat "+repeat);updateQueue();});
  favorite.addEventListener("click",()=>toggleSaved(tracks[index]?.id,"favorites"));
  $("queueButton").addEventListener("click",e=>{queuePanel.hidden=!queuePanel.hidden;e.currentTarget.setAttribute("aria-expanded",String(!queuePanel.hidden));updateQueue();});
  query.addEventListener("input",renderList);listFilter.addEventListener("change",renderList);$("saveTarget").addEventListener("change",renderList);
  $("playlistForm").addEventListener("submit",e=>{e.preventDefault();const field=$("playlistName"),name=field.value.trim().slice(0,80);if(!name||lists.length>=199)return;const id="list-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7);lists.push({id,name,trackIds:[]});saveLists();renderLists();$("saveTarget").value=id;listFilter.value="all";field.value="";renderList();});
  $("playListButton").addEventListener("click",()=>{baseQueue=chosenIds();if(baseQueue.length)load(tracks.findIndex(t=>t.id===baseQueue[0]),true);else notice.textContent="Add or select songs before playing.";});
  if("mediaSession" in navigator){for(const [action,fn] of Object.entries({play:()=>startPlayback(),pause:()=>pausePlayback(),previoustrack:()=>advance(false,true),nexttrack:()=>advance(),seekto:e=>{const cap=tracks[index]?.previewSeconds?Math.min(audio.duration,tracks[index].previewSeconds):audio.duration;if(Number.isFinite(cap)&&Number.isFinite(e.seekTime))audio.currentTime=Math.max(0,Math.min(cap,e.seekTime));}})){try{navigator.mediaSession.setActionHandler(action,fn);}catch{}}}
  audio.addEventListener("play",()=>{play.textContent="❚❚";play.setAttribute("aria-label","Pause");if("mediaSession"in navigator)navigator.mediaSession.playbackState="playing";});
  audio.addEventListener("pause",()=>{play.textContent="▶";play.setAttribute("aria-label","Play");if("mediaSession"in navigator)navigator.mediaSession.playbackState="paused";if(raf){cancelAnimationFrame(raf);raf=null;}});
  audio.addEventListener("error",()=>{notice.textContent="Audio unavailable. Press Play to retry.";});
  volume.addEventListener("input", () => { audio.volume = Number(volume.value); });
  seek.addEventListener("input", () => {
    if (!Number.isFinite(audio.duration)) return;
    const track = tracks[index];
    const cap = track.previewSeconds ? Math.min(audio.duration, track.previewSeconds) : audio.duration;
    audio.currentTime = (Number(seek.value) / 100) * cap;
    syncVideo();
  });

  audio.addEventListener("loadedmetadata", () => {
    const track = tracks[index];
    const cap = track.previewSeconds ? Math.min(audio.duration, track.previewSeconds) : audio.duration;
    duration.textContent = fmt(cap);
  });

  audio.addEventListener("timeupdate", () => {
    const track = tracks[index];
    const cap = track.previewSeconds ? Math.min(audio.duration || track.previewSeconds, track.previewSeconds) : audio.duration;
    currentTime.textContent = fmt(audio.currentTime);
    if (Number.isFinite(cap) && cap > 0) seek.value = Math.min(100, audio.currentTime / cap * 100);
    syncVideo();
    if (track.previewSeconds && audio.currentTime >= track.previewSeconds) {
      pausePlayback();
      previewEnded = true;
      audio.currentTime = 0;
      seek.value = 0;
      currentTime.textContent = "0:00";
      notice.textContent = "Preview complete";
      purchase.hidden = true;
    }
  });

  audio.addEventListener("ended", () => advance(true));
  window.addEventListener("resize", resizeCanvas);
  document.addEventListener("visibilitychange", () => {if(document.hidden){video.pause();if(raf){cancelAnimationFrame(raf);raf=null;}}else if(!audio.paused){if(!video.hidden)video.play().catch(()=>{});if(!raf&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)drawMotion();}});

  renderLists();renderList();
  resizeCanvas();
  drawMotion();
  // Beans can deep-link to an already published NBL song. Do not auto-play:
  // the visitor must deliberately press Play to start audio.
  let requestedTrack = "";
  try { requestedTrack = new URLSearchParams(window.location.search).get("track") || ""; } catch {}
  const initialIndex = tracks.findIndex(track =>
    typeof track?.id === "string" && track.id === requestedTrack);
  baseQueue=allIds;
  if (tracks.length) load(initialIndex >= 0 ? initialIndex : 0, false);
})();
