import type {Metadata,Viewport} from 'next';
import '@fontsource/inter/400.css';import '@fontsource/inter/500.css';import '@fontsource/inter/600.css';import '@fontsource/inter/700.css';import '@fontsource/poppins/500.css';import '@fontsource/poppins/600.css';import '@fontsource/poppins/700.css';
import './globals.css';
export const metadata:Metadata={title:'PamellaApp — Sua jornada rumo à aprovação',description:'Estudo livre e simulados personalizados.',manifest:'/manifest.webmanifest',icons:{icon:'/logo.svg'}};
export const viewport:Viewport={themeColor:'#14243D',width:'device-width',initialScale:1};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="pt-BR"><body>{children}</body></html>}
