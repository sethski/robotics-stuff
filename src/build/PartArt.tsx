import { memo, useId } from 'react';

function Gradient({ id, colors, vertical = false }: { id: string; colors: string[]; vertical?: boolean }) {
  return (
    <linearGradient id={id} x2={vertical ? 0 : 1} y2={vertical ? 1 : 0}>
      {colors.map((color, i) => <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />)}
    </linearGradient>
  );
}

const steel = ['#849098', '#f9fdff', '#c2cdd7', '#838f99', '#4b5965', '#303840', '#778694'];
const gold = ['#fff796', '#ffdf30', '#ffbe00', '#e68c00'];
const rubber = ['#5a6069', '#393e44', '#20252c', '#0b0e13', '#141820'];

function Chassis() {
  const plate = useId();
  const edge = useId();
  const shape = 'M0 5 5 0H74L79 5V41L74 46H5L0 41Z';
  return (
    <g transform="matrix(.75 -.38 .71 .52 4 38)">
      <defs>
        <Gradient id={plate} colors={['#444d5a', '#606b76', '#4d5562', '#303b46']} />
        <Gradient id={edge} colors={['#39414a', '#14191f', '#090d13', '#525963']} />
      </defs>
      <path d={shape} transform="translate(-4 4)" fill="#080c11" stroke="#667180" strokeWidth=".7" />
      <path d="M0 5V41L5 46H74L70 50H1L-4 45V9Z" fill={`url(#${edge})`} />
      <path d={shape} fill={`url(#${plate})`} stroke="#aeb9c2" strokeWidth="1.1" />
      <path d="M0 5 5 0H74M0 5V41L5 46H74" stroke="#e4e9f2" strokeWidth=".7" fill="none" />
      {[6, 40].map(y => (
        <g key={y} transform={`translate(0 ${y})`}>
          {[6, 73].map(x => (
            <g key={x} transform={`translate(${x} 0)`}>
              <circle r="3.65" fill="#161a20" stroke="#828d99" />
              <circle cy="-.6" r="2.75" fill="#cad2dc" stroke="#e9f2fd" strokeWidth=".6" />
              <path d="M-1.55-.6l.8-1.3H.75l.8 1.3-.8 1.3H-.75Z" fill="#17202c" />
            </g>
          ))}
          {[14, 33, 52].map(x => (
            <rect key={x} x={x} y="-2" width="13" height="4" rx="2" fill="#0b1017" stroke="#929ba7" strokeWidth=".7" />
          ))}
        </g>
      ))}
      {[14, 23, 32].map(y => (
        <g key={y} transform={`translate(0 ${y})`}>
          {[8, 17, 26, 35, 44, 53, 62, 71].map(x => (
            <circle key={x} cx={x} r="2.25" fill="#10141b" stroke="#8d98a5" strokeWidth=".65" />
          ))}
        </g>
      ))}
    </g>
  );
}

// The tread blocks follow the visible back half of the tyre. Their depth projects to the left.
const tread = Array.from({ length: 15 }, (_, index) => {
  const angle = (index / 15 + .5) * Math.PI;
  const point = (t: number, x: number, r = 30) =>
    `${x + r * Math.cos(angle + t)} ${r * Math.sin(angle + t)}`;
  const face = `M${point(.01, 0)}L${point(.01, -19)} ${point(.16, -19)} ${point(.16, 0)}Z`;
  const rib = `M${point(.01, -13)}L${point(.08, -10)} ${point(.01, -7)}`;
  return { face, rib, light: Math.round(43 - Math.sin(angle) * 29) };
});

function Wheel() {
  const tyre = useId();
  const rim = useId();
  return (
    <g transform="translate(58 38) rotate(15) scale(.84 1)">
      <defs>
        <Gradient id={tyre} colors={rubber} vertical />
        <Gradient id={rim} colors={gold} vertical />
      </defs>
      <path d="M0-29H-19a29 29 0 0 0 0 58H0Z" fill="#090b0e" stroke="#71767e" strokeWidth=".6" />
      {tread.map(({ face, rib, light }) => (
        <g key={face}>
          <path d={face} fill={`rgb(${light} ${light + 5} ${light + 11})`} stroke="#080b0e" strokeWidth=".8" />
          <path d={rib} fill="none" stroke="#0d1017" strokeWidth="1.5" />
        </g>
      ))}
      <circle r="28.7" fill={`url(#${tyre})`} stroke="#090d11" strokeWidth="1.4" />
      <circle r="28" fill="none" stroke="#151920" strokeWidth="4.5" strokeDasharray="1.4 4.46" />
      <circle r="24.8" fill="none" stroke="#686e76" strokeWidth=".6" />
      <circle r="22.8" fill="#080c10" stroke="#0e1317" strokeWidth="1.7" />
      <circle r="21" fill="#b57000" />
      <circle cx="1.6" r="20.5" fill={`url(#${rim})`} stroke="#ffe678" />
      <g transform="translate(1.6 0)">
        <circle r="17" fill="#151819" stroke="#ae6200" strokeWidth="1.5" />
        {Array.from({ length: 6 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 60 + 9})`}>
            <path d="M-5-6-4-18H3L5-6Z" fill="#af6300" />
            <path d="M-2.8-6-2.3-18H2.3L3-6Z" fill="#ffcc00" stroke="#ffdf34" strokeWidth=".65" />
          </g>
        ))}
        <circle r="8.5" fill="#bd7100" />
        <circle cx="1" r="8" fill={`url(#${rim})`} stroke="#ffec63" strokeWidth=".9" />
        <circle cx="1" r="5.5" fill="#da8a00" />
        <path d="M-2-3H4A4.3 4.3 0 0 1 4 3H-2Z" fill="#231b16" />
      </g>
    </g>
  );
}

function Motor() {
  const caseId = useId();
  const cap = useId();
  return (
    <g transform="rotate(-20 50 36)">
      <defs>
        <Gradient id={caseId} colors={gold} vertical />
        <Gradient id={cap} colors={steel} vertical />
      </defs>
      <path d="M83 19h8l4 4v2H83ZM84 41h10v4h-10Z" fill="#f3bb64" />
      <rect x="74" y="19" width="15" height="27" rx="5" fill="#cc3b27" stroke="#ff7856" />
      <rect x="48" y="18" width="36" height="30" rx="4" fill={`url(#${cap})`} />
      <path d="M72 19q4 12 3 22M79 20q3 6 2 17" fill="none" stroke="#28323b" strokeWidth="1.4" />
      <path d="M60 22h8v2h-8ZM64 31h5v6h-5Z" fill="#27303a" />
      <path d="M9 34Q9 20 21 17H54L60 24V47L53 53H22Q9 50 9 34" fill={`url(#${caseId})`} stroke="#d98500" />
      <path d="M12 24Q15 17 23 17H54L60 24H26Q16 24 15 36L10 37Z" fill="#ffea55" />
      <path d="M19 18H50M17 26Q21 23 27 24H59" stroke="#fff9ab" strokeWidth="1.3" fill="none" />
      <path d="M48 17H54L60 23V46L54 52H49V24L43 17Z" fill="#e59500" />
      <path d="M49 24H60V46H49Z" fill="#ffc400" />
      <path d="M40 24V50M46 24V50" stroke="#ea9e00" strokeWidth="1.5" />
      <path d="M42 25V50M48 25V50" stroke="#ffeb59" strokeWidth="1.2" />
      <path d="M19 17 15 12Q16 8 21 8L27 17" fill="#d0d5d7" />
      {[29, 43].map(y => (
        <g key={y} transform={`translate(54 ${y})`}>
          <circle r="2.65" fill="#b07100" />
          <circle r="2.2" fill="#bdc5cd" />
          <path d="M-1.2 0H1.2M0-1.2V1.2" stroke="#292f37" />
        </g>
      ))}
      <circle cx="27" cy="38" r="11.5" fill="#c87e00" />
      <ellipse cx="27" cy="37" rx="11.5" ry="10" fill={`url(#${caseId})`} stroke="#fff27d" />
      <ellipse cx="27" cy="37" rx="7.7" ry="7" fill="#996009" />
      <path d="M21 41Q20 34 30 32L41 45L31 52Z" fill="#e2e6e9" />
      <path d="M21 41Q21 37 24 36L34 48L31 52Z" fill="#8b959e" />
      <path d="M25 34 28 33 38 45 35 46Z" fill="#fff" />
      <ellipse cx="36" cy="48" rx="6" ry="4.6" transform="rotate(-38 36 48)" fill="#c5d0d7" stroke="#fafafa" />
      <ellipse cx="36" cy="48" rx="2.5" ry="1.7" transform="rotate(-38 36 48)" fill="#434e56" />
    </g>
  );
}

function Mount({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r="2.2" stroke="#e1e6da" strokeWidth="1.3" fill="#14222b" />;
}

function Header({ x, y, count }: { x: number; y: number; count: number }) {
  const width = count * 3;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M0 0h${width}l4-6v-3H4L0-3Z`} fill="#10151c" />
      <path d="M0 0V-3L4-9V-6Z" fill="#262e3b" />
      <rect x="4" y="-10" width={width} height="4" fill="#414c5c" stroke="#788590" strokeWidth=".5" />
      {Array.from({ length: count }, (_, i) => (
        <rect key={i} x={4.65 + i * 3} y="-9" width="1.65" height="2" fill="#070c11" stroke="#dab87e" strokeWidth=".5" />
      ))}
    </g>
  );
}

function Uno() {
  const board = useId();
  const port = useId();
  const outline = 'M0 0H63L68 5V44L63 49H0Z';
  return (
    <g transform="matrix(.87 -.38 .61 .55 5 39)">
      <defs>
        <Gradient id={board} colors={['#019bd3', '#0885bd', '#0058a7']} />
        <Gradient id={port} colors={['#a3b3c2', '#fff', '#c0cbd6']} />
      </defs>
      <path d={outline} transform="translate(-2 3)" fill="#03294b" stroke="#2974af" />
      <path d={outline} fill={`url(#${board})`} stroke="#45c2ee" />
      <Mount x={4} y={4} />
      <Mount x={4} y={44} />
      <Mount x={63} y={41} />
      <Mount x={63} y={8} />
      <path d="M5 26H21L29 35H60M4 29H20L28 38H56M20 7V13L27 20H61M20 9H55L62 16V36" stroke="#60ceef" strokeWidth=".65" fill="none" />
      <Header x={13} y={5} count={8} />
      <Header x={39} y={5} count={7} />
      <g stroke="#edfaff" strokeWidth="1.35" fill="none">
        <path d="M40 13C35 5 28 18 36 18C41 18 42 9 47 11S50 20 44 18Q42 17 40 13" />
        <path d="M34 14H37M44 14H48M46 12V16" />
      </g>
      {[10, 14, 18].map(y => <rect key={y} x="55" y={y} width="4" height="1.8" fill="#ffdb68" />)}
      <rect x="21" y="16" width="8" height="7" fill="#162434" stroke="#c8e2e5" />
      <circle cx="13" cy="5" r="3.2" fill="#e94a36" stroke="#ffe6cc" />
      <path d="M28 23H58M25 35H55" strokeWidth="4" stroke="#e5dac0" strokeDasharray="1.4 1" />
      <path d="M24 35V27L27 23H57V31L54 35Z" fill="#10151b" />
      <rect x="27" y="23" width="30" height="8" rx="1" fill="#2b3542" stroke="#737e89" strokeWidth=".6" />
      <circle cx="29" cy="29" r=".8" fill="#aab5c0" />
      <path d="M32 26H43M32 28H40" stroke="#8292a1" strokeWidth=".7" />
      {[23, 27].map(x => (
        <g key={x}>
          <rect x={x} y="9" width="2.6" height="5" fill="#dbe9e9" />
          <rect x={x} y="10" width="2.6" height="3" fill="#484854" />
        </g>
      ))}
      <path d="M-5 25V12L3 1H21V14L13 25Z" fill="#818e9c" />
      <rect x="3" y="1" width="18" height="13" fill={`url(#${port})`} stroke="#e9f6ff" />
      <path d="M-5 25V12L3 1V14Z" fill="#64727e" stroke="#e8eef6" strokeWidth="1.5" />
      <path d="M-3 20V13L1 7V15Z" fill="#182432" />
      <path d="M-2 17V14L0 11V14Z" fill="#e1e6ef" />
      <path d="M0 42V33L6 25H17V34L11 42Z" fill="#0e151d" />
      <path d="M6 25H17V34H6Z" fill="#344353" stroke="#516076" />
      <ellipse cx="3" cy="33" rx="2.8" ry="5" fill="#070b11" stroke="#83909a" />
      <circle cx="3" cy="33" r="1.3" fill="#d5e4f1" />
      <Header x={17} y={48} count={8} />
      <Header x={44} y={48} count={5} />
    </g>
  );
}

function Infrared() {
  const board = useId();
  const lens = useId();
  return (
    <g transform="matrix(.92 -.38 .65 .75 5 44)">
      <defs>
        <Gradient id={board} colors={['#13adac', '#078687', '#065861']} />
        <Gradient id={lens} colors={['#80bed9', '#17304a', '#080e1b']} vertical />
      </defs>
      <rect x="-2" y="3" width="80" height="25" rx="3" fill="#012b33" stroke="#208787" />
      <rect width="80" height="25" rx="3" fill={`url(#${board})`} stroke="#40ddd4" />
      <Mount x={5} y={13} />
      <Mount x={75} y={13} />
      <path d="M5 5H23L35 17H45L60 2H74M4 21H27L31 17H50L54 21H75" stroke="#5ddacc" fill="none" strokeWidth=".7" />
      <path d="M36 5H45M36 10H45" stroke="#ecdaac" strokeWidth="3" strokeDasharray="1.5 1" />
      <rect x="35" y="5" width="10" height="5" fill="#182229" stroke="#4c5e68" strokeWidth=".6" />
      <circle cx="37" cy="8" r=".65" fill="#bbb" />
      {[0, 40].map(x => (
        <g key={x} transform={`translate(${x} 0)`}>
          <rect x="11" y="9" width="18" height="12" fill="none" stroke="#c8faf7" />
          <path d="M12 20V10L17 3H33V13L28 20Z" fill="#0c1019" stroke="#182334" />
          <path d="M12 20V10L17 3V13Z" fill="#222a32" />
          <rect x="17" y="3" width="16" height="10" rx="1.2" fill="#303947" stroke="#72818c" />
          {[21, 29].map(cx => (
            <g key={cx}>
              <circle cx={cx} cy="8" r="3.2" fill={`url(#${lens})`} stroke="#060910" />
              <circle cx={cx - .7} cy="6.5" r=".85" fill="#c9e8ff" />
            </g>
          ))}
          <rect x="9" y="0" width="6" height="3" rx=".8" fill="#f04238" stroke="#ffded3" />
          <path d="M9 1H14" stroke="#ff9e7b" />
        </g>
      ))}
      <path d="M33 13H47V18H33Z" fill="#172332" />
      {[35, 38.5, 42, 45.5].map(x => (
        <path key={x} d={`M${x} 16v18`} stroke="#f4c46b" strokeWidth="1.55" />
      ))}
      <path d="M33 14H47V17H33Z" fill="#39424a" stroke="#5f6570" />
    </g>
  );
}

function Ultrasonic() {
  const board = useId();
  const can = useId();
  const mesh = useId();
  return (
    <g transform="matrix(.9 -.16 0 1 5 21)">
      <defs>
        <Gradient id={board} colors={['#188cff', '#0c62ce', '#064291']} />
        <Gradient id={can} colors={steel} vertical />
        <pattern id={mesh} width="2" height="2" patternUnits="userSpaceOnUse">
          <rect width="2" height="2" fill="#273242" />
          <circle cx="1" cy="1" r=".72" fill="#00050c" />
        </pattern>
      </defs>
      <rect x="-2" y="-2" width="90" height="40" rx="2.2" fill="#153e84" stroke="#2e88d8" />
      <rect width="90" height="40" rx="2.2" fill={`url(#${board})`} stroke="#52b4ff" />
      {[4, 86].map(x => <g key={x}><Mount x={x} y={4} /><Mount x={x} y={36} /></g>)}
      <rect x="39" y="5" width="12" height="5" rx="2.5" fill="#ebeff3" stroke="#445368" />
      <path d="M41 29H49M39 32H51" stroke="#77cbff" strokeWidth="1.5" />
      {[37.5, 42.5, 47.5, 52.5].map(x => (
        <g key={x}>
          <path d={`M${x} 38v15`} stroke="#c6a66c" strokeWidth="2" />
          <path d={`M${x} 38v15`} stroke="#fff2d2" strokeWidth=".8" />
          <rect x={x - 2.5} y="36" width="5" height="7" rx="1" fill="#121b28" stroke="#394758" />
        </g>
      ))}
      {[21, 67].map(x => (
        <g key={x} transform={`translate(${x} 20)`}>
          <circle r="18" fill="#06346f" stroke="#d7e9ff" strokeWidth=".8" />
          <path d="M-8 15A17 17 0 0 1 8-15L17-10 1 20Z" fill={`url(#${can})`} />
          <circle cx="9" cy="5" r="17" fill={`url(#${can})`} stroke="#e6edf0" strokeWidth=".8" />
          <circle cx="9" cy="5" r="14" fill="#485561" stroke="#f4f8ff" strokeWidth="1.8" />
          <circle cx="9" cy="5" r="12.5" fill={`url(#${mesh})`} stroke="#0a1016" />
          <circle cx="9" cy="5" r="9.8" fill="none" stroke="#576172" opacity=".52" />
        </g>
      ))}
    </g>
  );
}

function Battery() {
  const cell = useId();
  const copper = useId();
  return (
    <g transform="translate(3 2) scale(.94) rotate(-22 50 36)">
      <defs>
        <Gradient id={cell} colors={['#232932', '#606976', '#313841', '#13161c', '#070a0d']} vertical />
        <Gradient id={copper} colors={['#be5e22', '#ffdb9c', '#f6924d', '#c5602f', '#682f1f']} vertical />
      </defs>
      <path d="M75 28Q91 9 99 31" stroke="#0b0e10" strokeWidth="3" fill="none" />
      <path d="M72 31Q97 18 97 40" stroke="#e74336" strokeWidth="2.7" fill="none" />
      <path d="M4 14H77L90 24V61H17L4 51Z" fill="#12161d" stroke="#727b89" />
      <path d="M4 14H77L90 24H17Z" fill="#5a606c" />
      <path d="M4 14V51L17 61V24Z" fill="#343943" />
      {[0, 1].map(index => (
        <g key={index} transform={`translate(13 ${24 + index * 17})`}>
          <rect width="67" height="17" y="-8.5" rx="4.5" fill={`url(#${cell})`} stroke="#0d121b" strokeWidth=".7" />
          {index === 1
            ? <path d="M53-8.5H65Q72 0 65 8.5H53Q59 0 53-8.5" fill={`url(#${copper})`} />
            : <path d="M1-8.5H14Q20 0 14 8.5H1Z" fill={`url(#${copper})`} />}
          <ellipse cx="1" rx="3.7" ry="8.4" fill={index === 1 ? '#7b8491' : '#8f482d'} stroke={index === 1 ? '#e4ecf2' : '#ffc890'} strokeWidth="1.2" />
          <ellipse cx={index === 1 ? 1 : -.5} rx="2.2" ry="4.8" fill="#becbd8" stroke="#353d47" strokeWidth=".7" />
          <path d={index === 1 ? 'M45 0H52M48.5-3.5V3.5M8 0H14' : 'M20 0H27M23.5-3.5V3.5M57 0H63'} stroke="#fff4df" strokeWidth="1.6" />
        </g>
      ))}
      <path d="M17 50H84V26L90 24V61H17Z" fill="#10151d" stroke="#4f5762" />
      <path d="M4 16 10 21V43L17 50V61L4 51Z" fill="#323945" />
      <path d="M10 43 17 50H84L81 47H14Z" fill="#656b77" />
      <path d="M17 51H84M4 16V51L17 60" fill="none" stroke="#8894a0" strokeWidth=".8" />
      <path d="M22 55H40M62 55H80" stroke="#373f49" strokeWidth="1.3" />
    </g>
  );
}

const thumbnails: Record<string, () => React.JSX.Element> = {
  'uno-r3': Uno,
  'ir-line-pair': Infrared,
  'hc-sr04': Ultrasonic,
  'battery-pack': Battery,
  'chassis-2wd': Chassis,
  'wheel-65': Wheel,
  'dc-motor': Motor,
};

export const PartArt = memo(function PartArt({ partId }: { partId: string }) {
  const Part = thumbnails[partId];
  const shadow = useId();
  if (!Part) return null;
  return (
    <svg width="100%" height="100%" viewBox="0 0 100 72" aria-hidden="true">
      <defs>
        <radialGradient id={shadow}>
          <stop stopOpacity=".62" />
          <stop offset="1" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="61" rx="41" ry="10" fill={`url(#${shadow})`} />
      <Part />
    </svg>
  );
});
