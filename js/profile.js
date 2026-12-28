import {supabase,requireUser,setupCommon,showToast,traduz,showAvatar} from "./supabase.js";
setupCommon();
const user=await requireUser();
const $=id=>document.getElementById(id);
if(user){
  const {data,error}=await supabase.from("profiles").select("name,level,show_in_ranking").eq("id",user.id).single();
  if(error)showToast(traduz(error),"error");
  else{$("name").value=data.name;$("level").value=data.level||"";$("ranking").checked=data.show_in_ranking;}
  $("profile-form").addEventListener("submit",async e=>{
    e.preventDefault();
    const button=e.target.querySelector("button");button.disabled=true;
    try{
      const changes={name:$("name").value.trim(),level:$("level").value,show_in_ranking:$("ranking").checked};
      const file=$("photo").files[0];
      if(file){
        const path=`${user.id}/avatar.jpg`;
        const up=await supabase.storage.from("avatars").upload(path,await shrink(file),{upsert:true,contentType:"image/jpeg"});
        if(up.error)throw up.error;
        changes.avatar_url=supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl+"?t="+Date.now();
      }
      const saved=await supabase.from("profiles").update(changes).eq("id",user.id);
      if(saved.error)throw saved.error;
      await supabase.auth.updateUser({data:{name:changes.name}});
      await showAvatar();
      showToast("Perfil salvo!");
    }catch(err){showToast(traduz(err),"error");}
    button.disabled=false;
  });
}
// Recorta a foto em um quadrado de 256px para o envio ficar leve.
async function shrink(file){
  const img=await createImageBitmap(file),side=Math.min(img.width,img.height);
  const c=document.createElement("canvas");c.width=c.height=256;
  c.getContext("2d").drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,256,256);
  return new Promise(ok=>c.toBlob(ok,"image/jpeg",0.85));
}
