/** Filtro de cor de um elemento aceso. */
export type Ink = 'phosphor' | 'amber' | 'red' | 'blue';
/** Altura de um display de segmentos: sm 24px, md 40px, lg 64px, xl 104px. */
export type SegSize = 'sm' | 'md' | 'lg' | 'xl';

/** <vfd-panel> — o vidro e o mapa fixo de zonas. Filhos com data-zone = status | source | main | unit | meter. */
export interface PanelProps {
  /** Estado de energia. 'lamp' é usado pela sequência de arranque de VFD.Power. */
  power?: 'on' | 'off' | 'lamp';
  /** Largura fixa em px. O painel é desenhado para um ecrã; não se adapta ao contentor. */
  width?: number;
  /** Brilho do display: 3 (default), 2, 1 ou off. */
  dimmer?: '3' | '2' | '1' | 'off';
  /** 'zones' (default): status/source/main/unit/meter. 'grid': coordenadas fixas com data-at="col linha largura altura". */
  layout?: 'zones' | 'grid';
  /** Colunas da grelha (default 24). */
  cols?: number;
  /** Linhas da grelha (default 6). */
  rows?: number;
}

/** <vfd-seg7> — leitura numérica em 7 segmentos (+ ponto decimal, dois pontos). */
export interface Seg7Props {
  /** Texto a mostrar. '.' acende o DP da célula anterior; ':' acende os dois pontos; '|' reserva-os apagados. */
  value?: string;
  /** Número fixo de células de dígito. As vazias ficam fantasma. */
  digits?: number;
  /** Posições (1-based, da esquerda) depois das quais existem fisicamente dois pontos, ex. "3" ou "2,4". Não ocupam largura. */
  colons?: string;
  /** Default 'right'. */
  align?: 'left' | 'right';
  size?: SegSize;
  ink?: Ink;
  /** Fósforo com dimmer (phosphor-dim). */
  dim?: boolean;
  /** Os segmentos acesos piscam (timing-blink). Para valores em edição. */
  blink?: boolean;
}

/** <vfd-seg14> — alfanumérico em 14 segmentos (estrela). */
export interface Seg14Props {
  value?: string;
  digits?: number;
  /** Default 'left'. */
  align?: 'left' | 'right';
  size?: SegSize;
  ink?: Ink;
  dim?: boolean;
  blink?: boolean;
  /** Mostra o spinner de ocupado em todas as células. */
  busy?: boolean;
}

/** <vfd-ann> — indicador de posição fixa; o conteúdo é o rótulo. */
export interface AnnunciatorProps {
  on?: boolean;
  boxed?: boolean;
  blink?: boolean;
  icon?: 'play' | 'pause' | 'stop' | 'rec' | 'ffwd' | 'rew' | 'eject';
  ink?: Ink;
}

/** <vfd-meter> — medidor de nível segmentado, um canal. */
export interface LevelMeterProps {
  /** 0–1 */
  value?: number;
  /** 0–1, segmento de pico mantido. */
  peak?: number;
  /** Default 32. */
  segments?: number;
  /** Fração a partir da qual os segmentos são âmbar. Default 0.75. */
  hot?: number;
  /** Fração a partir da qual são vermelhos. Default 0.92. */
  clip?: number;
  /** Rótulo do canal, ex. 'L'. */
  label?: string;
  /** Escala serigrafada, separada por vírgulas, distribuída igualmente: "-30,-20,-10,-5,0,+3". */
  scale?: string;
}

/** <vfd-lamp> — pictograma de aviso: bloco cheio com o ícone recortado. */
export interface LampProps {
  on?: boolean;
  blink?: boolean;
  icon?: 'oil' | 'temp' | 'battery' | 'fuel' | 'fault' | 'lamp' | 'brake' | 'power' | 'up' | 'down' | 'play' | 'pause' | 'stop' | 'rec' | 'ffwd' | 'rew' | 'eject';
  /** Default 'amber'. */
  ink?: Ink;
  size?: 'xs' | 'md' | 'lg';
  /** Nome acessível. */
  label?: string;
}

/** <vfd-glyph> — imagem feita de partes fixas que acendem e apagam; anima por frames. */
export interface GlyphProps {
  /** wifi, signal, talk, car, tire, meal, fan, seek, battery — ou um registado com VFD.Glyph.register. */
  icon?: 'wifi' | 'signal' | 'talk' | 'car' | 'tire' | 'meal' | 'fan' | 'seek' | 'battery' | string;
  /** Partes acesas, separadas por espaços. Omitido: o estado de repouso do glifo. */
  lit?: string;
  /** Partes acesas em âmbar (ex. a porta aberta). */
  warn?: string;
  /** Partes acesas em vermelho. */
  alarm?: string;
  /** Frames separados por '/', cada um com as partes acesas: "dot w1 / dot w2 / dot w3". */
  frames?: string;
  /** Toca os frames em ciclo (timing-frame); 'once' para no último. */
  play?: boolean | 'once';
  blink?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  ink?: Ink;
  label?: string;
}

/** <vfd-wedge> — cunha triangular que aponta para um alvo fixo: aceso = aviso, a piscar = atividade. */
export interface WedgeProps {
  /** Para onde aponta. Default 'right'. */
  dir?: 'right' | 'left' | 'up' | 'down';
  on?: boolean;
  blink?: boolean;
  ink?: Ink;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

/** <vfd-dots> — matriz de pontos: células de caracteres 5×7 ou ecrã de píxeis livres. */
export interface DotMatrixProps {
  /** 'char' (default): células 5×7 com texto. 'pixel': grelha livre desenhada pela API. */
  mode?: 'char' | 'pixel';
  /** Modo char: caracteres por linha (default 16) e linhas (default 2). */
  cols?: number;
  rows?: number;
  /** Modo char: texto; linhas separadas por quebra de linha ou "\n". */
  text?: string;
  /** Modo char: alinhar todas as linhas à direita. */
  align?: 'left' | 'right';
  /** Modo char: índice da linha que faz scroll, um carácter de cada vez. */
  scroll?: number;
  /** Modo char: "coluna,linha" de um cursor de bloco a piscar. */
  cursor?: string;
  /** Modo pixel: pontos na horizontal (default 64) e na vertical (default 16). */
  width?: number;
  height?: number;
  /** Passo entre pontos em px (default --dot-pitch). */
  pitch?: number;
  /** Forma dos pontos. Default 'square'. */
  dot?: 'square' | 'round';
  ink?: Ink;
}
/** Métodos de <vfd-dots mode="pixel">: desenhar e depois flush(). */
export interface DotMatrixApi {
  clear(): this;
  set(x: number, y: number, on?: boolean): this;
  get(x: number, y: number): 0 | 1;
  /** Texto na fonte 5×7 (6 pontos por carácter). */
  print(x: number, y: number, text: string): this;
  /** Linhas de '1'/'#' para pontos acesos. */
  bitmap(x: number, y: number, rows: string[]): this;
  flush(): this;
}

/** <vfd-phosphor> — terminal persistente, de fósforo de alta persistência, com letra monoespaçada; o que muda desvanece devagar. */
export interface PhosphorScreenProps {
  /** Default 40 × 12. */
  cols?: number;
  rows?: number;
  /** Texto inicial. */
  text?: string;
  /** Tamanho da letra em px (default 15). */
  'font-size'?: number;
  /** Cursor de bloco a piscar no fim do texto. */
  cursor?: boolean;
  ink?: Ink;
}
/** Métodos de <vfd-phosphor>. */
export interface PhosphorScreenApi {
  write(text: string): this;
  println(text?: string): this;
  setLines(lines: string[]): this;
  clear(): this;
  /** Traço vetorial, pontos em 0..1; substitui o anterior, que desvanece com a persistência. */
  plot(points: [number, number][], opts?: { closed?: boolean; width?: number }): this;
}

/** <vfd-key> — botão físico: tampa uniforme, legenda impressa à volta (ou na tampa), LED opcional. Eventos: press, hold (≥550ms), repeat (com repeat). */
export interface KeyProps {
  label?: string;
  /** Onde fica a legenda. Default 'bottom'. */
  'label-pos'?: 'inside' | 'top' | 'bottom' | 'left' | 'right';
  /** round (default) — a forma de série; square/rect/pill para a exceção (ação principal). */
  /** glass: botão pequeno num recorte do vidro, legenda gravada no vidro (ou acesa no display, se for contextual). */
  shape?: 'round' | 'square' | 'rect' | 'capsule' | 'pill' | 'glass';
  /** Default: key-size. Só quando for mesmo necessário. */
  size?: 'sm' | 'lg';
  /** LED do botão. Presente = o botão tem LED; 'off' = lente apagada. */
  led?: 'green' | 'amber' | 'red' | 'off';
  /** Onde fica o LED. Default: o lado oposto à legenda (nunca do mesmo lado). */
  'led-pos'?: 'inside' | 'top' | 'bottom' | 'left' | 'right';
  /** Pisca a seco: slow (aviso) ou fast (crítico). */
  'led-blink'?: 'slow' | 'fast';
  /** Cor da lente apagada quando difere do LED aceso. */
  lens?: 'green' | 'amber' | 'red';
  /** Tecla do computador, sem modificadores: letra, algarismo, ArrowUp/Down/Left/Right, Enter, Space, Escape. Escondida; aparece a amarelo no lugar da legenda enquanto se mantém Cmd, Alt ou Ctrl. */
  hotkey?: string;
  /** LED de confirmação: pisca 1 ou 2 vezes a cada press (e repeat); 'manual' = só com key.ack(n). Para ações sem outra resposta visível. */
  ack?: '' | '1' | '2' | 'manual';
  /** Mantido premido, emite 'repeat' a cada 120ms (teclas ▲/▼). */
  repeat?: boolean;
  disabled?: boolean;
}

/** <vfd-knob> — rotativo com patamares (exceção). Evento 'step' com detail.delta = ±1; roda do rato, arrastar vertical, setas. */
export interface KnobProps {
  label?: string;
  'label-pos'?: 'top' | 'bottom' | 'left' | 'right';
  /** Patamares por volta. Default 24. */
  detents?: number;
}

/** VFD.Cursor(opts) — seleção indireta movida por 1, 2 ou mais botões (ou um rotativo). */
export interface CursorProps {
  count: number;
  index?: number;
  /** Dá a volta no fim. Default true (obrigatório com um só botão). */
  wrap?: boolean;
  onChange?: (index: number) => void;
}
/** Métodos de VFD.Cursor. */
export interface CursorApi {
  index: number;
  count: number;
  next(): this;
  prev(): this;
  set(i: number): this;
  bind(keys: { next?: HTMLElement; prev?: HTMLElement; first?: HTMLElement; last?: HTMLElement; knob?: HTMLElement }): this;
}

/** VFD.Selector(opts) — uma de N opções, cada uma com o seu botão e LED (seletor de entrada). Devolve um Cursor. */
export interface SelectorProps {
  keys: HTMLElement[] | HTMLCollection;
  index?: number;
  /** Cor do LED da opção escolhida. Default 'green'. */
  led?: 'green' | 'amber' | 'red';
  onChange?: (index: number, key: HTMLElement) => void;
}

/** <vfd-deck> — vários painéis numa janela de tamanho fixo; trocar de painel desliza a fita como uma peça física. Evento 'change'. */
export interface DeckProps {
  /** x (default): esquerda → direita. y: cima → baixo. */
  axis?: 'x' | 'y';
  /** Tamanho fixo da janela e de cada painel, em px. */
  width?: number;
  height?: number;
  /** Painel visível (0-based). */
  index?: number;
}
/** Métodos de <vfd-deck>. */
export interface DeckApi {
  readonly panels: HTMLElement[];
  go(index: number): this;
  next(): this;
  prev(): this;
}

/** Fósforo de um campo CRT: P1 verde (default) ou P3 âmbar. */
export type CrtInk = 'p1' | 'p3';
/** <vfd-field> — caixa de texto: um campo CRT atrás do vidro do VFD. Por dentro é um <input> (rows=1) ou <textarea> nativo, por isso aceita qualquer língua, teclados de composição (IME) e texto da direita para a esquerda. Eventos nativos 'input' e 'change'. */
export interface FieldProps {
  /** Linhas visíveis. 1 (default) = <input>; mais = <textarea>. A altura é fixa: não cresce com o texto. */
  rows?: number;
  /** Scanlines do CRT. Omitido (default): nenhuma. 'static': fixas. 'interlace': sobem e descem 1px 60×/s. */
  scan?: 'static' | 'interlace';
  ink?: CrtInk;
  /** Largura em px. Omitido: a largura do contentor. */
  width?: number;
  /** Nome acessível (aria-label do campo nativo), quando não há <label>. */
  label?: string;
  /** Cursor: bloco a piscar (default) ou 'bar' para a barra nativa. */
  caret?: 'block' | 'bar';
  value?: string;
  placeholder?: string;
  name?: string;
  /** Default 'auto': a direção segue o texto escrito. */
  dir?: 'auto' | 'ltr' | 'rtl';
  /** Default false. */
  spellcheck?: boolean;
  maxlength?: number;
  minlength?: number;
  required?: boolean;
  readonly?: boolean;
  disabled?: boolean;
  autocomplete?: string;
  inputmode?: string;
  pattern?: string;
  enterkeyhint?: string;
}
/** Métodos de <vfd-field>. */
export interface FieldApi {
  value: string;
  /** O <input> ou <textarea> nativo. */
  readonly input: HTMLInputElement | HTMLTextAreaElement;
  focus(options?: FocusOptions): void;
  select(): void;
}

/** VFD.Zone(opts) — prioridade e tempo de exibição de uma zona. */
export interface ZoneProps {
  /** Conteúdo de base. */
  base?: unknown;
  /** Pinta a zona. meta = { temporary, priority, key }. */
  render: (content: unknown, meta: { temporary: boolean; priority?: 'info' | 'adjust' | 'warn' | 'critical'; key?: string }) => void;
  /** Elemento role="status" aria-live="polite" onde as mensagens são anunciadas. */
  live?: HTMLElement;
  onChange?: (content: unknown, meta: object) => void;
}
/** Métodos de VFD.Zone. */
export interface ZoneApi {
  base(content: unknown): this;
  /** ms por defeito: timing-overlay para info/adjust, Infinity para warn/critical. */
  show(content: unknown, opts?: { priority?: 'info' | 'adjust' | 'warn' | 'critical'; key?: string; ms?: number; say?: string }): this;
  clear(keyOrPriority?: string): this;
}

/** VFD.ClockSet(opts) — acertar as horas com SET, + e −. Devolve a máquina de estados (RUN, SET_H, SET_M, DONE). */
export interface ClockSetProps {
  /** Seg7 para HH:MM. */
  clock: HTMLElement;
  /** Seg7 para os segundos (opcional). */
  seconds?: HTMLElement;
  /** Indicador SET (opcional). */
  ann?: HTMLElement;
  set: HTMLElement;
  plus: HTMLElement;
  minus: HTMLElement;
  h?: number;
  m?: number;
  s?: number;
  onChange?: (t: { h: number; m: number; s: number }) => void;
  onCommit?: (t: { h: number; m: number; s: number }) => void;
}

/** <vfd-bar> — barra segmentada vertical ou horizontal, com escala serigrafada e pictogramas de limite. */
export interface BarGaugeProps {
  value?: number;
  peak?: number;
  /** Default 16. */
  segments?: number;
  /** Default 'v'. */
  orient?: 'v' | 'h';
  /** As células crescem com o valor (cunha). */
  taper?: boolean;
  /** Abaixo ou igual: acende a seta vermelha de baixo. */
  low?: number;
  /** Acima ou igual: acende a seta vermelha de cima. */
  high?: number;
  /** Rótulos da escala, de baixo para cima (ou esquerda → direita). */
  scale?: string;
  label?: string;
  icon?: LampProps['icon'];
  hot?: number;
  clip?: number;
}

/** <vfd-arc> — barras ao longo de uma curva; os filhos ficam no centro. */
export interface ArcGaugeProps {
  value?: number;
  peak?: number;
  /** Default 32. */
  segments?: number;
  /** semi 180°, arc 270°, ring 360°, ramp curva ascendente (conta-rotações). Default 'semi'. */
  shape?: 'semi' | 'arc' | 'ring' | 'ramp';
  /** As barras crescem ao longo da escala (sempre em ramp). */
  taper?: boolean;
  scale?: string;
  /** Default 0.8. */
  hot?: number;
  /** Default 0.92. */
  clip?: number;
}

/** <vfd-matrix> — tabela X/Y de estado: um retângulo aceso por linha, ou um só ponto. */
export interface StateMatrixProps {
  /** Estados (colunas), separados por vírgulas. */
  cols?: string;
  /** Máquinas (linhas). Omitido: uma linha sem rótulo. */
  rows?: string;
  /** Estado atual de cada linha, por nome ou índice. */
  state?: string;
  /** Modo X/Y: "coluna,linha" — um único ponto aceso. */
  point?: string;
  /** Filtro por coluna, ex. ",,,,red" para FAULT. */
  inks?: string;
}

/** VFD.Machine(def) — máquina de estados finita com transições temporizadas. */
export interface MachineProps {
  initial: string;
  states: Record<string, { enter?: (prev: string | null, data?: unknown) => void; after?: [number | string, string]; on?: Record<string, string> }>;
  /** Eventos válidos em qualquer estado. */
  on?: Record<string, string>;
  onChange?: (state: string, prev: string | null) => void;
}

/** <vfd-spectrum> — analisador de espectro em matriz de células. */
export interface SpectrumProps {
  bands?: number;
  rows?: number;
  /** Níveis 0–1 separados por vírgulas. */
  values?: string;
  /** Anima com dados de demonstração. */
  live?: boolean;
}

/** VFD.Power — sequências de ligar/desligar sobre um <vfd-panel>. */
export interface PowerProps {
  /** OFF → LAMP → SETTLE → READY */
  on(panel: HTMLElement): Promise<void>;
  off(panel: HTMLElement): Promise<void>;
  /** LAMP → SETTLE sem desligar. */
  lampTest(panel: HTMLElement): Promise<void>;
  /** Faz descer todos os gráficos de barras de dentro de root da escala cheia até ao valor. */
  settle(root: HTMLElement): Promise<void[]>;
}
