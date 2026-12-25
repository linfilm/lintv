// Optional CloudBase Web SDK 3.x adapter. Not imported by the local-only build.
// The future account page supplies its initialized Auth client after consent.
export function cloudBaseAuth(auth){
  const unwrap=({data,error})=>{
    if(error)throw error;
    return data;
  };
  return {
    async requestSms(phone,{register=false}={}){
      const challenge=unwrap(await auth.signInWithOtp({
        phone,options:{shouldCreateUser:register}
      }));
      // Keep the challenge in memory. Do not write phone numbers or tokens to the library.
      return async token=>unwrap(await challenge.verifyOtp({token}));
    },
    async linkWechat(){
      return unwrap(await auth.linkIdentity({provider:'wechat'}));
    },
    async wechatLoginUrl(){
      const {url}=unwrap(await auth.signInWithOAuth({
        provider:'wechat',options:{redirectTo:new URL('./',location.href).href}
      }));
      const target=new URL(url);
      if(target.protocol!=='https:')throw Error('微信授权地址无效');
      return target.href;
    },
    onChange:listener=>auth.onAuthStateChange(listener),
    session:async()=>unwrap(await auth.getSession()),
    signOut:async()=>unwrap(await auth.signOut())
  };
}
