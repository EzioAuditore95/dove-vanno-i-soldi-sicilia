// Disegna l'anteprima del sito: il titolo e la mappa a bolle del racconto in home.
import { ImageResponse } from "next/og";
import { Marchio } from "@/components/marchio";
import { ALTEZZA, LARGHEZZA } from "@/lib/bolle";
import { caratteri } from "@/lib/caratteri";
import { COLORI } from "@/lib/cartolina";
import { comuni, confini, rendiconti } from "@/lib/dati";
import { numero } from "@/lib/format";
import { creaRacconto } from "@/lib/racconto";
import { REGIONE, SITE_URL } from "@/lib/regione";

export async function immagineSito(formato: { width: number; height: number }): Promise<ImageResponse> {
  // Il primo passo del racconto è la mappa: le prime due posizioni di ogni bolla.
  const { bolle } = creaRacconto(comuni, rendiconti, confini);
  const larga = 660;
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", fontFamily: "Barlow", fontWeight: 500, background: COLORI.brand, color: COLORI["on-brand"] }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 540, padding: "48px 0 48px 60px" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <Marchio lato={76} />
            <div style={{ marginLeft: 20, fontSize: 25, fontWeight: 700, color: COLORI["on-brand-2"] }}>Dati pubblici, sito non ufficiale</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", flexDirection: "column", fontFamily: "Barlow Condensed", fontWeight: 800, fontSize: 98, lineHeight: 0.95 }}>
              <div>Dove vanno</div>
              <div>i soldi</div>
              <div style={{ color: COLORI.accent }}>{REGIONE.deiAbitanti}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", fontSize: 30, lineHeight: 1.25, marginTop: 20, color: COLORI["on-brand-2"] }}>
              <div>{`La Regione e ${numero(comuni.length)} Comuni.`}</div>
              <div>Cerca il tuo.</div>
            </div>
          </div>
          <div style={{ fontSize: 27, fontWeight: 700 }}>{SITE_URL.replace(/^https?:\/\//, "")}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", width: larga }}>
          <svg width={larga} height={(larga * ALTEZZA) / LARGHEZZA} viewBox={`0 0 ${LARGHEZZA} ${ALTEZZA}`}>
            {bolle.map((b) => <circle key={b.slug} cx={b.p[0]} cy={b.p[1]} r={b.r} fill={COLORI.accent} />)}
          </svg>
        </div>
      </div>
    ),
    { ...formato, fonts: await caratteri },
  );
}
