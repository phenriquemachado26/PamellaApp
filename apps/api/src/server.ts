import {createApp} from './app.ts';
const app=await createApp();
await app.listen({host:'0.0.0.0',port:Number(process.env.PORT??4000)});
