"use client";
import {useEffect,useRef} from "react";
import {useRouter} from "next/navigation";
import {useAccount} from "@/components/Account";
export function StatsGate({serverEmail}:{serverEmail:string|null}){
  const {session}=useAccount(),router=useRouter(),email=session?.user?.email??null,refreshed=useRef(serverEmail);
  useEffect(()=>{if(email&&refreshed.current!==email){refreshed.current=email;router.refresh();}},[email,router]);
  return <section className="game-card"><h1>Посещения</h1><p className="game-empty">{email?<>Вы вошли как <strong>{email}</strong>. Статистика доступна только владельцу сайта. Выйдите и войдите в аккаунт владельца.</>:"Статистика доступна только владельцу сайта. Нажмите «Войти» вверху справа."}</p></section>;
}
