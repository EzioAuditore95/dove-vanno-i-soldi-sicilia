// Disegna la cartolina come immagine PNG: verticale da scaricare, orizzontale per l'anteprima dei link.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { Marchio } from "@/components/marchio";
import { cartolinaDi, COLORI, corpoNome, fontiDi, forma, riquadro, type NumeroChiave } from "@/lib/cartolina";
import { confini, contesto, nomeProvincia } from "@/lib/dati";
import { numero } from "@/lib/format";
import { NOME_SITO, SITE_URL } from "@/lib/regione";
import type { Comune } from "@/lib/tipi";

export const VERTICALE = { width: 1080, height: 1350 };
export const ORIZZONTALE = { width: 1200, height: 630 };

const carattere = (file: string) => readFile(join(process.cwd(), "assets/caratteri", file));
const fonts = Promise.all([
  carattere("barlow-latin-500-normal.woff").then((data) => ({ name: "Barlow", data, weight: 500 as const, style: "normal" as const })),
  carattere("barlow-latin-700-normal.woff").then((data) => ({ name: "Barlow", data, weight: 700 as const, style: "normal" as const })),
  carattere("barlow-condensed-latin-800-normal.woff").then((data) => ({ name: "Barlow Condensed", data, weight: 800 as const, style: "normal" as const })),
]);

/** Il francobollo: il bordo dentellato e dentro la forma del Comune. */
function Francobollo({ comune, lato }: { comune: Comune; lato: number }) {
  const [W, H, PASSO, R] = [200, 240, 20, 6.5];
  const tracciato = forma(confini.comuni[comune.istat]);
  const q = riquadro(tracciato);
  const scala = Math.min(132 / q.w, 172 / q.h);
  const denti = [
    ...Array.from({ length: W / PASSO + 1 }, (_, i) => [[i * PASSO, 0], [i * PASSO, H]]).flat(),
    ...Array.from({ length: H / PASSO - 1 }, (_, i) => [[0, (i + 1) * PASSO], [W, (i + 1) * PASSO]]).flat(),
  ];
  return (
    <svg width={lato} height={(lato * H) / W} viewBox={`0 0 ${W} ${H}`}>
      <rect width={W} height={H} fill={COLORI.accent} />
      {denti.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={R} fill={COLORI.brand} />)}
      <path d={tracciato} fill={COLORI.brand} transform={`translate(${W / 2 - scala * (q.x + q.w / 2)} ${H / 2 - scala * (q.y + q.h / 2)}) scale(${scala})`} />
    </svg>
  );
}

function Riga({ n, ultima, grande }: { n: NumeroChiave; ultima: boolean; grande: boolean }) {
  return (
    <div style={{ display: "flex", flexGrow: 1, alignItems: "center", justifyContent: "space-between", borderBottom: ultima ? "none" : `2px solid ${COLORI.line}` }}>
      <div style={{ display: "flex", flexDirection: "column", width: grande ? 540 : 330 }}>
        <div style={{ fontSize: grande ? 36 : 25, fontWeight: 700, lineHeight: 1.15, color: COLORI.text, textWrap: "balance" }}>{n.nome}</div>
        <div style={{ fontSize: grande ? 29 : 21, marginTop: 6, color: COLORI.muted }}>{`Comuni simili: ${n.simili}`}</div>
      </div>
      <div style={{ fontFamily: "Barlow Condensed", fontWeight: 800, fontSize: grande ? 104 : 66, lineHeight: 1, color: COLORI.data, whiteSpace: "nowrap" }}>{n.valore}</div>
    </div>
  );
}

export async function immagineCartolina(c: Comune, formato: typeof VERTICALE): Promise<ImageResponse> {
  const verticale = formato.height > formato.width;
  const { stato, numeri, confronto, mancante } = cartolinaDi(c, contesto(c));
  const righe = verticale ? numeri : numeri.slice(0, 3);
  const luogo = `Provincia di ${nomeProvincia(c.provincia)}, ${numero(c.abitanti)} abitanti`;
  const firma = (colore: string) => (
    <div style={{ display: "flex", alignItems: "center" }}>
      <Marchio lato={verticale ? 68 : 52} />
      <div style={{ display: "flex", flexDirection: "column", marginLeft: 16, color: colore }}>
        <div style={{ fontSize: verticale ? 30 : 23, fontWeight: 700 }}>{NOME_SITO}</div>
        {verticale && <div style={{ fontSize: 26 }}>{SITE_URL.replace(/^https?:\/\//, "")}</div>}
      </div>
    </div>
  );
  const titolo = (larghezza: number, massimo: number) => (
    <div style={{ display: "flex", flexDirection: "column", width: larghezza }}>
      <div style={{ fontFamily: "Barlow Condensed", fontWeight: 800, fontSize: corpoNome(c.nome, larghezza, massimo), lineHeight: 0.95 }}>{c.nome}</div>
      <div style={{ fontSize: verticale ? 31 : 24, lineHeight: 1.25, marginTop: 18, color: COLORI["on-brand-2"] }}>{luogo}</div>
      {stato && <div style={{ fontSize: verticale ? 31 : 24, lineHeight: 1.25, marginTop: 6, fontWeight: 700 }}>{stato}</div>}
    </div>
  );
  const base = { display: "flex", width: "100%", height: "100%", fontFamily: "Barlow", fontWeight: 500, background: COLORI.raised } as const;
  const disegno = verticale ? (
    <div style={{ ...base, flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: COLORI.brand, color: COLORI["on-brand"], padding: "44px 64px", minHeight: 360 }}>
        {titolo(670, 148)}
        <Francobollo comune={c} lato={232} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, padding: "8px 64px 0" }}>
        {righe.map((n, i) => <Riga key={n.id} n={n} ultima={i === righe.length - 1} grande />)}
      </div>
      <div style={{ display: "flex", flexDirection: "column", padding: "22px 64px 40px", borderTop: `6px solid ${COLORI.accent}` }}>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 24, lineHeight: 1.35, color: COLORI.muted, marginBottom: 22 }}>
          <div>{confronto}</div>
          {mancante && <div>{mancante}</div>}
          <div>{`${fontiDi(righe)} Dettagli e limiti sono sul sito.`}</div>
          <div>Un dato insolito non è un&apos;accusa. Progetto civico, non ufficiale.</div>
        </div>
        {firma(COLORI.text)}
      </div>
    </div>
  ) : (
    <div style={base}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 520, background: COLORI.brand, color: COLORI["on-brand"], padding: "44px 48px" }}>
        <Francobollo comune={c} lato={130} />
        {titolo(424, 104)}
        {firma(COLORI["on-brand"])}
      </div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, padding: "20px 48px" }}>
        {righe.map((n, i) => <Riga key={n.id} n={n} ultima={i === righe.length - 1} grande={false} />)}
        <div style={{ fontSize: 18, color: COLORI.muted }}>{fontiDi(righe)}</div>
      </div>
    </div>
  );
  return new ImageResponse(disegno, { ...formato, fonts: await fonts });
}
