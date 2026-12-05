/* Pulse Stories: surface the videos already visible in Stream Feeds.
 * No new APIs, uploads, reposts, or changes to Meta/YouTube publishing.
 * Static source links keep the rail useful when the current feed is quiet.
 */
function initializePulseStories(){
  const section=document.querySelector("#pulseStories");
  const strip=document.querySelector("#pulseStoryFeedVideos");
  const feed=document.querySelector("#feedItems");
  if(!section||!strip||!feed)return;
  function highlightFor(card,index){
    const media=card.querySelector(".social-media");
    if(!media)return null;
    const video=media.querySelector("video");
    const youtube=media.querySelector('iframe[src^="https://www.youtube-nocookie.com/embed/"]');
    const embedded=media.querySelector(".social-embed-play");
    if(!video&&!youtube&&!embedded)return null;
    const provider=youtube?"YouTube":embedded
      ?(embedded.textContent.match(/YouTube|Instagram|Facebook|Threads/i)?.[0]||"Social video")
      :"Pulse video";
    const author=card.querySelector(".social-author")?.textContent?.trim()||"NBL member";
    const button=document.createElement("button");
    button.type="button";
    button.className="pulse-highlight pulse-story-video-highlight";
    button.setAttribute("aria-label","Open "+provider+" from "+author+" in your Pulse feed");
    const circle=document.createElement("span");
    circle.className="pulse-highlight-circle pulse-story-video-circle";
    circle.setAttribute("aria-hidden","true");
    const play=document.createElement("span");
    play.className="pulse-story-video-play";
    play.textContent="▶";
    if(video){
      // The real native video is the card visual: cloned, muted, no controls.
      const preview=video.cloneNode(false);
      preview.muted=true;preview.preload="metadata";preview.controls=false;
      preview.removeAttribute("autoplay");
      circle.append(preview);
    } else if(youtube){
      const match=youtube.getAttribute("src")?.match(/^https:\/\/www\.youtube-nocookie\.com\/embed\/([A-Za-z0-9_-]{11})(?:[?#]|$)/);
      if(match){
        const cover=document.createElement("img");
        cover.src="https://i.ytimg.com/vi/"+match[1]+"/hqdefault.jpg";
        cover.alt="";cover.loading="lazy";cover.referrerPolicy="no-referrer";
        circle.append(cover);
      }
    }
    circle.append(play);
    const name=document.createElement("span");
    name.className="pulse-story-video-title";
    name.textContent=provider;
    button.append(circle,name);
    button._pulseStory={card,video,youtube,embedded,author,provider};
    button.addEventListener("click",()=>{
      if(!card.isConnected)return;
      const fallback=()=>{
        card.scrollIntoView({block:"center",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
        if(video){video.focus({preventScroll:true});void video.play().catch(()=>{});}
        else if(embedded){embedded.click();}
        else if(youtube){youtube.focus({preventScroll:true});}
      };
      // Non-video embeds have no playable video: keep the current behaviour.
      if(!video&&!youtube){fallback();return;}
      // The viewer loads dynamically, after core binding; failure falls
      // back to scrolling to the original card, with a real toast.
      void (async()=>{
        try{
          const viewer=await import("./pulse-story-viewer.mjs");
          const items=[...strip.children].map((child)=>child._pulseStory).filter(Boolean);
          const index=Math.max(0,items.indexOf(button._pulseStory));
          const played=await viewer.openPulseStoryViewer(items,index);
          if(!played)fallback();
        }catch{
          document.dispatchEvent(new CustomEvent("pulse:toast",{detail:{message:"Could not open the story viewer. Showing the post instead."}}));
          fallback();
        }
      })();
    });
    return button;
  }
  function sync(){
    // Read the live, already-authorized feed DOM; never fetch private media or create new posts.
    const cards=[...feed.querySelectorAll(".social-card")].slice(0,16);
    const videos=[];
    for(let i=0;i<cards.length&&videos.length<6;i++){
      const item=highlightFor(cards[i],i);
      if(item)videos.push(item);
    }
    strip.replaceChildren(...videos);
    strip.hidden=videos.length===0;
    section.dataset.hasVideoHighlights=String(videos.length>0);
  }
  new MutationObserver(sync).observe(feed,{childList:true});
  sync();
}
if(document.readyState==="loading")
  document.addEventListener("DOMContentLoaded",initializePulseStories,{once:true});
else initializePulseStories();
