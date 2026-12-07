import ScrollThread from "./ScrollThread";
import Closing from "./Closing";
import Slogan from "./Slogan";

const INFINITY =
  "M485 425C540 360 600 300 685 300C775 300 810 360 810 425C810 490 775 550 685 550C600 550 540 490 485 425C430 360 370 300 285 300C195 300 160 360 160 425C160 490 195 550 285 550C370 550 430 490 485 425Z";

const WHATS = "5511970882495";

const CATEGORIAS = [
  { slug: "bolsas", nome: "Bolsas", texto: "Feitas à mão, ponto por ponto, para acompanhar você." },
  { slug: "tapetes", nome: "Tapetes", texto: "Trama firme, feita à mão, para o chão da sua casa." },
  { slug: "passadeiras", nome: "Passadeiras", texto: "Longas, feitas à mão, para dar caminho ao ambiente." },
  { slug: "sousplats", nome: "Sousplats", texto: "Para a mesa receber como merece, tudo feito à mão." },
  { slug: "conjuntos", nome: "Conjuntos de tapetes", texto: "Peças que se completam, feitas para o mesmo ambiente." },
];

export default function Home() {
  return (
    <main>
      <ScrollThread />
      <section className="hero" aria-label="Ahava">
        <svg
          className="hero-logo"
          viewBox="70 240 860 580"
          role="img"
          aria-label="Ahava"
          style={{ width: "min(600px, 82vw)", maxHeight: "58svh", height: "auto" }}
        >
          <defs>
            <mask id="reveal" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
              <path
                className="hero-thread"
                d={INFINITY}
                pathLength={1}
                fill="none"
                stroke="#fff"
                strokeWidth="110"
                strokeLinecap="round"
                strokeDasharray="1 2"
                strokeDashoffset="1.05"
              />
            </mask>
            <clipPath id="top"><rect x="0" y="0" width="1000" height="610" /></clipPath>
            <clipPath id="bottom"><rect x="0" y="610" width="1000" height="390" /></clipPath>
          </defs>
          <image className="hero-name" href="/logo/ahava-logo.png" width="1000" height="1000" clipPath="url(#bottom)" />
          <image href="/logo/ahava-logo.png" width="1000" height="1000" clipPath="url(#top)" mask="url(#reveal)" />
          <circle className="hero-dot" cx="485" cy="425" r="7" fill="#e0c095" opacity="0" />
        </svg>
      </section>

      <Slogan />

      {CATEGORIAS.map((c, i) => (
        <section
          key={c.slug}
          id={c.slug}
          className={`cat ${i % 2 === 0 ? "cat-white cat-a" : "cat-ivory cat-b"}`}
        >
          <svg
            className="cat-divider"
            viewBox="0 0 100 12"
            aria-hidden="true"
            focusable="false"
          >
            <circle cx="3" cy="6" r="2.2" fill="#e0c095" />
            {Array.from({ length: 7 }).map((_, k) => (
              <ellipse
                key={k}
                cx={18 + k * 12}
                cy="6"
                rx="8"
                ry="4"
                fill="none"
                stroke="#e0c095"
                strokeWidth="1"
              />
            ))}
          </svg>
          <div
            className="cat-photo"
            style={{ backgroundImage: `url(/categorias/${c.slug}.jpg)` }}
            role="img"
            aria-label={c.nome}
          />
          <div className="cat-info">
            <span className="cat-index" aria-hidden="true">
              {String(i + 1).padStart(2, "0")} / {String(CATEGORIAS.length).padStart(2, "0")}
            </span>
            <h2 className="cat-title">{c.nome}</h2>
            <span className="cat-rule" aria-hidden="true" />
            <p className="cat-text">{c.texto}</p>
            <a
              className="cat-link"
              href={`https://wa.me/${WHATS}?text=${encodeURIComponent(
                `Oi! Tenho interesse em ${c.nome.toLowerCase()} da Ahava.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Pedir pelo WhatsApp
            </a>
          </div>
        </section>
      ))}

      <Closing />
    </main>
  );
}