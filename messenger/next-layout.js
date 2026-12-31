/* Grok messenger adoption: presentation and bounded reply helpers only.
 * No transport, account, storage, provider or fixture creation. */
(function(root){
  "use strict";
  const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const canReply=(preview,me,thread)=>preview===true&&me?.messengerReplyToValidated===true&&thread?.thread_type==="direct";
  function sameThreadMessage(messages,threadId,messageId){
    if(!UUID.test(String(threadId||""))||!UUID.test(String(messageId||"")))return null;
    return (Array.isArray(messages)?messages:[]).find(x=>x?.id===messageId&&x?.threadId===threadId&&!x.deleted)||null;
  }
  function quote(messages,threadId,messageId){
    const m=sameThreadMessage(messages,threadId,messageId);
    if(!m)return null;
    return {id:m.id,threadId,author:"@"+String(m.sender?.handle||"NBL member"),text:String(m.body||"").slice(0,140)};
  }
  function current(snapshot,identity,threadId){
    return Boolean(snapshot?.userId&&snapshot.userId===identity?.userId&&snapshot.generation===identity?.generation&&snapshot.threadId===threadId);
  }
  const api=Object.freeze({canReply,sameThreadMessage,quote,current});
  root.NBLMessengerNext=api;
  if(root.document&&root.location){
    const selected=new URL(root.location.href).searchParams.get("layout")==="standalone";
    if(selected)root.document.documentElement.dataset.messengerLayout="standalone";
  }
})(globalThis);

