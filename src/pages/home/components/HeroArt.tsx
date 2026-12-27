/**
 * Inline version of /assets/hero-art.svg so the desktop motion system can move
 * each cube and redraw the connecting lines. Static markup matches the asset.
 */
export const HERO_ART_ANCHORS = [
  [159.271, 85.2734],
  [451.952, 506.002],
  [49.5176, 716.366],
] as const;

export const HERO_ART_LINKS = [[0, 1], [1, 2], [2, 0]] as const;

const linePath = (a: number, b: number) =>
  `M${HERO_ART_ANCHORS[a][0]} ${HERO_ART_ANCHORS[a][1]}L${HERO_ART_ANCHORS[b][0]} ${HERO_ART_ANCHORS[b][1]}`;

export function HeroArt() {
  return (
    <div className="hero-art" aria-hidden="true">
      <svg className="hero-art-svg" viewBox="0 0 523 746" width="523" height="746" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g className="ha-lines">
          {HERO_ART_LINKS.map(([a, b]) => (
            <path key={`${a}-${b}`} className="ha-line" d={linePath(a, b)} pathLength={1} stroke="#852A58" strokeWidth="1.45591" />
          ))}
        </g>
        <g className="ha-cube" data-cube="0">
          <g className="ha-cube-in">
            <g className="ha-faces">
              <path d="M158.999 3.10352L234.344 45.0001L158.999 86.8966L83.6543 45.0001L158.999 3.10352Z" fill="#1B191F" />
              <path d="M83.6543 45L158.999 86.8966V176.897L83.6543 135V45Z" fill="#100E14" />
              <path d="M234.345 45L159 86.8966V176.897L234.345 135V45Z" fill="#141218" />
            </g>
            <path className="ha-edge" pathLength={1} d="M158.999 176.897L83.6543 135V45.0001L158.999 3.10352L234.344 45.0001V135L158.999 176.897ZM234.344 45.0001L158.999 86.8966M158.999 86.8966L83.6543 45.0001M158.999 86.8966V176.897" stroke="#F7F3F0" strokeOpacity="0.28" strokeWidth="1.37931" />
          </g>
        </g>
        <g className="ha-cube" data-cube="1">
          <g className="ha-cube-in">
            <g className="ha-faces">
              <path d="M451.599 426.322L508.306 456.58L451.599 486.839L394.893 456.58L451.599 426.322Z" fill="#F6AFD1" />
              <path d="M394.793 456.5L451.5 486.759V551.759L394.793 521.5V456.5Z" fill="#BE84A0" />
              <path d="M508.207 456.5L451.5 486.759V551.759L508.207 521.5V456.5Z" fill="#8C6479" />
            </g>
            <path className="ha-edge" pathLength={1} d="M451.5 551.758L394.793 521.5V456.5L451.5 426.241L508.207 456.5V521.5L451.5 551.758ZM508.207 456.5L451.5 486.758M451.5 486.758L394.793 456.5M451.5 486.758V551.758" stroke="#F7F3F0" strokeOpacity="0.28" strokeWidth="1.03448" />
          </g>
        </g>
        <g className="ha-cube" data-cube="2">
          <g className="ha-cube-in">
            <g className="ha-faces">
              <path d="M52.6848 652.632L94.3227 674.744L52.6848 696.856L11.0469 674.744L52.6848 652.632Z" fill="#F82B93" />
              <path d="M10.8613 674.75L52.4993 696.862V744.362L10.8613 722.25V674.75Z" fill="#B20A67" />
              <path d="M94.1379 674.75L52.5 696.862V744.362L94.1379 722.25V674.75Z" fill="#8D1C57" />
            </g>
            <path className="ha-edge" pathLength={1} d="M52.4993 744.362L10.8613 722.25V674.75L52.4993 652.638L94.1372 674.75V722.25L52.4993 744.362ZM94.1372 674.75L52.4993 696.862M52.4993 696.862L10.8613 674.75M52.4993 696.862V744.362" stroke="#F7F3F0" strokeOpacity="0.28" strokeWidth="0.758621" />
          </g>
        </g>
      </svg>
    </div>
  );
}
