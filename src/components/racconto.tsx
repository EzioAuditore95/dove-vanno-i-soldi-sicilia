import { Fonte } from "@/components/fonte";
import { RaccontoBolle, type TestoPasso } from "@/components/racconto-bolle";
import { comuni, confini, rendiconti } from "@/lib/dati";
import { euroCompatto, numero, percentuale } from "@/lib/format";
import { creaRacconto } from "@/lib/racconto";

const racconto = creaRacconto(comuni, rendiconti, confini);

/** Il racconto a scorrimento della home. I numeri delle frasi vengono tutti da `creaRacconto`. */
export function Racconto() {
  const { bolle, scene, numeri: n } = racconto;
  const [senzaProcedura, riequilibrio, dissesto] = n.tari.perStato;
  const passi: TestoPasso[] = [
    {
      id: "mappa", breve: "Mappa", titolo: `La Sicilia in ${numero(n.comuni)} bolle`,
      corpo: <p>Ogni bolla è un Comune, grande quanto i suoi abitanti. Metà dei siciliani vive in {numero(n.meta)} Comuni; l&apos;altra metà si divide tra i restanti {numero(n.comuni - n.meta)}.</p>,
    },
    {
      id: "crisi", breve: "Crisi", titolo: `Il ${n.crisi.quota} dei siciliani vive in un Comune in dissesto o in riequilibrio`,
      corpo: (
        <>
          <p>Sono {numero(n.crisi.comuni)} Comuni, al 31 dicembre 2025. In {numero(n.crisi.dissesto)} c&apos;è il <strong>dissesto</strong>: il Comune non riusciva più a pagare i debiti o a garantire i servizi essenziali.</p>
          <p>Altri {numero(n.crisi.riequilibrio)} seguono un <strong>piano di riequilibrio</strong>, che spalma i debiti su più anni per evitarlo.</p>
        </>
      ),
    },
    {
      id: "rendiconti", breve: "Conti", titolo: `Di ${numero(n.rendiconti.senza)} Comuni non si vede come è finito il ${n.anno}`,
      corpo: (
        <>
          <p>Il rendiconto dice come si è chiuso l&apos;anno, e va approvato entro il 30 aprile successivo. Nella banca dati dello Stato quello del {n.anno} manca per {numero(n.rendiconti.senza)} Comuni, dove vivono {numero(n.rendiconti.abitanti)} persone.</p>
          <p>Tra questi ci sono {numero(n.rendiconti.dissestoSenza)} dei {numero(n.crisi.dissesto)} Comuni in dissesto, che possono avere tempi diversi.</p>
        </>
      ),
    },
    {
      id: "tari", breve: "TARI", titolo: `Su 100 euro di TARI, entro l'anno ne arrivano ${numero(n.tari.su100)}`,
      corpo: (
        <>
          <p>È la tassa sui rifiuti del {n.anno}, nei {numero(n.tari.comuni)} Comuni con il dato. Una parte del resto arriva dopo.</p>
          <p>Il valore di mezzo è {percentuale(senzaProcedura.valore)} nei Comuni senza procedure e {percentuale(riequilibrio.valore)} in quelli in riequilibrio. In dissesto è {percentuale(dissesto.valore)}, ma il dato c&apos;è per {numero(dissesto.quanti)} Comuni su {numero(n.crisi.dissesto)}.</p>
        </>
      ),
    },
    {
      id: "disavanzo", breve: "Disavanzo", titolo: `${numero(n.disavanzo.comuni)} Comuni devono recuperare ${euroCompatto(n.disavanzo.euro)}`,
      corpo: (
        <>
          <p>È il <strong>disavanzo</strong>: i soldi che mancano una volta tolti quelli accantonati e quelli già vincolati. Riguarda {numero(n.disavanzo.comuni)} dei {numero(n.disavanzo.su)} Comuni con il rendiconto {n.anno}.</p>
          <p>Più una bolla è a destra, più pesa su ogni abitante. Va ripianato negli anni, con meno risorse per i servizi.</p>
        </>
      ),
    },
    {
      id: "tuo", breve: "Il tuo", titolo: "E il tuo Comune?",
      corpo: <p>Sceglilo dal menu o tocca la sua bolla: lo ritrovi in ogni passo del racconto. La sua scheda dice quanto spende, chi paga e che cosa vale la pena di chiedere. Un dato insolito non è un&apos;accusa.</p>,
    },
  ];
  return (
    <section className="section" id="racconto" aria-labelledby="racconto-titolo">
      <div className="section-head">
        <h2 id="racconto-titolo">I conti dei Comuni, una bolla alla volta</h2>
        <p>
          Scorri per vedere come cambiano. <a href="#numeri">Salta ai numeri</a>
        </p>
      </div>
      <RaccontoBolle bolle={bolle} scene={scene} passi={passi} anno={n.anno} contorni={{ province: confini.province, riquadri: confini.riquadri }} />
      <Fonte di={["popolazione", "crisi", "rendiconti"]} limiti={false} />
      <p className="note">
        I Comuni con meno di {numero(n.minimo)} abitanti circa hanno tutti la stessa bolla, altrimenti non si vedrebbero. Sulla mappa le bolle sono spostate quanto basta per non coprirsi.
      </p>
    </section>
  );
}
