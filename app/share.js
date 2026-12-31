// Links that reopen an exact view. State lives in the URL fragment.
function readView(){return new URLSearchParams(location.hash.slice(1))}
function viewLink(state){
  const url=new URL(location.href)
  url.search=''
  url.hash=new URLSearchParams(state).toString()
  return url.href
}
async function shareView(button,state,title){
  const url=viewLink(state),label=button.textContent
  if(navigator.share&&matchMedia('(pointer:coarse)').matches){
    try{await navigator.share({title,url})}catch(error){if(error.name!=='AbortError')console.error(error)}
    return
  }
  try{
    await navigator.clipboard.writeText(url)
    button.textContent='Link copied'
    setTimeout(()=>button.textContent=label,1800)
  }catch{prompt('Copy this link',url)}
}
