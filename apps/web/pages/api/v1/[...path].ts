import type {NextApiRequest,NextApiResponse} from 'next';
import {createApp} from '../../../../api/src/app.ts';

export const config={api:{bodyParser:false,externalResolver:true}};
let server:ReturnType<typeof createApp>|undefined;

export default async function handler(req:NextApiRequest,res:NextApiResponse){
  res.setHeader('Cache-Control','private, no-store');
  if(!process.env.WEB_ORIGIN || (process.env.COOKIE_SECRET?.length??0)<32){
    if(req.url?.split('?')[0]==='/api/v1/auth/google/start')return res.redirect(302,'/?login=unavailable');
    return res.status(503).json({message:'Autenticação ainda não configurada.'});
  }
  server??=createApp().catch(error=>{server=undefined;throw error});
  const app=await server;
  req.url=req.url!.replace(/^\/api\/v1\//,'/v1/');
  app.routing(req,res);
}
