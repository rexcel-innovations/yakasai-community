// The home page illustration: an old Kano roofline in the design system's greens, with adire
// patterns on the nearest walls. Replace with a photograph of Yakasai once the community supplies one.

type House = [x: number, width: number, height: number];
const GROUND = 620;

/** A flat mud roof with a zankwaye pinnacle (curved horn) at each corner and between. */
function roofline(houses: House[], horn: number) {
  return houses
    .map(([x, w, h]) => {
      const y = GROUND - h;
      const n = Math.max(1, Math.round(w / (horn * 3.2)));
      const step = (w - horn) / n;
      let d = `M${x} ${GROUND}V${y}`;
      for (let i = 0; i <= n; i++) {
        const px = x + i * step;
        d += `L${px} ${y}Q${px + horn * 0.12} ${y - horn * 0.9} ${px + horn / 2} ${y - horn * 1.7}Q${px + horn * 0.88} ${y - horn * 0.9} ${px + horn} ${y}`;
      }
      return `${d}L${x + w} ${GROUND}Z`;
    })
    .join("");
}

const FAR: House[] = [[0, 120, 210], [130, 90, 250], [240, 150, 200], [430, 110, 235], [560, 170, 205], [760, 100, 245], [880, 150, 215], [1060, 110, 255], [1190, 190, 210], [1400, 200, 240]];
const MID: House[] = [[-20, 190, 150], [200, 150, 178], [380, 210, 140], [620, 160, 172], [810, 220, 146], [1060, 150, 182], [1240, 190, 150], [1450, 180, 172]];

export function Skyline() {
  return (
    <svg viewBox="0 0 1600 620" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fdfdfd" />
          <stop offset="0.62" stopColor="#e6f5ee" />
          <stop offset="1" stopColor="#c2e7d5" />
        </linearGradient>
        <linearGradient id="far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#99d5b9" />
          <stop offset="1" stopColor="#c2e7d5" />
        </linearGradient>
        <pattern id="rings" width="46" height="46" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#fdfdfd" strokeWidth="2.4">
            <circle cx="23" cy="23" r="5" />
            <circle cx="23" cy="23" r="12" strokeDasharray="5 4" />
            <circle cx="23" cy="23" r="19" strokeDasharray="3 5" />
          </g>
        </pattern>
        <pattern id="teeth" width="30" height="36" patternUnits="userSpaceOnUse">
          <path d="M3 33L15 6L27 33Z M10 30L15 18L20 30" fill="none" stroke="#fdfdfd" strokeWidth="2.4" />
        </pattern>
        <pattern id="weave" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M20 3L37 20L20 37L3 20Z M20 12L28 20L20 28L12 20Z" fill="none" stroke="#fdfdfd" strokeWidth="2.4" />
        </pattern>
      </defs>
      <rect width="1600" height="620" fill="url(#sky)" />
      <circle cx="1235" cy="318" r="92" fill="#ca8a04" />
      {/* Minaret */}
      <path d="M1010 620V262l6-8v-28h-8v-12h14v-34q18-34 36 0v34h14v12h-8v28l6 8V620Z" fill="url(#far)" />
      <path d="M1040 180V148" stroke="#99d5b9" strokeWidth="5" />
      <path d={roofline(FAR, 13)} fill="url(#far)" />
      <path d={roofline(MID, 18)} fill="#3da778" />
      {/* Roof spouts and small windows catch the light from the right. */}
      <g fill="#ca8a04">
        {[258, 300, 690, 728, 1112, 1150, 1500].map((x) => (
          <path key={x} d={`M${x} 500v-16q7-11 14 0v16Z`} />
        ))}
      </g>
      {/* Nearest walls */}
      <path d={roofline([[-30, 330, 92], [330, 250, 118], [610, 360, 86], [1000, 260, 124], [1290, 340, 94]], 24)} fill="#005c37" />
      <g opacity="0.9">
        <rect x="0" y="548" width="290" height="72" fill="url(#rings)" />
        <rect x="346" y="520" width="218" height="100" fill="url(#teeth)" />
        <rect x="626" y="552" width="120" height="68" fill="url(#weave)" />
        <rect x="834" y="552" width="120" height="68" fill="url(#weave)" />
        <rect x="1016" y="516" width="228" height="104" fill="url(#rings)" />
        <rect x="1306" y="548" width="294" height="72" fill="url(#teeth)" />
      </g>
      {/* A lit doorway */}
      <path d="M757 620v-42q33-40 66 0v42Z" fill="#ca8a04" />
      <path d="M790 620v-57q22 2 33 15v42Z" fill="#a16207" />
    </svg>
  );
}
