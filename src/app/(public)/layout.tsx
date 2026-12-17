import type { ReactNode } from "react";
import Navbar from "@/components/layout/navbar";


export default function RootLayout({
  children,
}:{children:React.ReactNode;

}){
  return(
    <html lang="fr">

      <body>
        <Navbar/>
        {children}
      </body>

    </html>
  )
}
