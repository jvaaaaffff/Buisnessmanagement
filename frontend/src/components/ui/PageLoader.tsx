import NProgress from "nprogress";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export default function PageLoader(){

const location = useLocation();

useEffect(()=>{
  NProgress.start();

  const timer = setTimeout(()=>{
    NProgress.done();
  },300);

  return ()=>clearTimeout(timer)

},[location]);

return null;

}