import Link from "next/link";
import HowItWorks from "@/components/landing/howItWorks";
import { ArrowRight } from "lucide-react";
import SantaDancing from "@/components/santa-dancing";
import ForyouFooter from "@/components/layout/foryou-footer/foryou-footer";

export default function HomePage() {
  return (

    <>

      <main className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-6 py-16 lg:grid-cols-2">
        <div>
          <h1 className="text-6xl leading-[1.05]  text-slate-800 lg:text-7xl ">
            Dis-le avec <br />
            une <span className="text-red-600">carte</span> qui <br />
            te ressemble
          </h1>

          <div className="mt-8 max-w-md text-lg md:text-xl text-slate-500">
            <p>Cree des cartes uniques pour ceux qui comptent <br/>
              Choisis ton modele,personnalise ton message avec ou <br/>
              sans IA et partage tes voeux en quelque clics.
            </p>
          </div>

          <Link href="/modeles"
            className="mt-8 flex w-fit items-center gap-2 rounded-full bg-red-600 px-8 py-4 font-semibold text-white
           transition-colors hover:bg-red-700"
          >
            Commencer
            <ArrowRight className="size-5" />
          </Link>
        </div>

        <div className="flex items-center justify-center">
          <div className="flex size-80 items-center justify-center rounded-full bg-linear-to-br from-red-600 to-red-200 lg:size-[28rem]">
            <SantaDancing />
          </div>
        </div>


      </main>
      <HowItWorks />
      <ForyouFooter/>

    </>


  );
}
