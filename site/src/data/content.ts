// Todo o texto do site, em EN, PT e JA. Curto: portfólio, não tutorial.
// Regra: nada inventado. Dado que falta fica como TODO(kel) visível.

export type Lang = 'en' | 'pt' | 'ja';

/** idiomas do site: caminho, código para hreflang/lang e nomes (tela de escolha e barra) */
export const LANGS: {
  code: Lang;
  path: string;
  hreflang: string;
  ogLocale: string;
  label: string;
  name: string;
  /** "escolha o idioma" no próprio idioma */
  pick: string;
  /** rótulo acessível do link para este idioma */
  aria: string;
}[] = [
  { code: 'en', path: '/', hreflang: 'en', ogLocale: 'en_US', label: 'EN', name: 'English', pick: 'choose a language', aria: 'Read in English' },
  { code: 'pt', path: '/pt/', hreflang: 'pt-BR', ogLocale: 'pt_BR', label: 'PT', name: 'Português', pick: 'escolha o idioma', aria: 'Ler em português' },
  { code: 'ja', path: '/ja/', hreflang: 'ja', ogLocale: 'ja_JP', label: 'JA', name: '日本語', pick: '言語を選択', aria: '日本語で読む' },
];
/** páginas do site e o caminho de cada uma por idioma (alternados, barra, tela de idioma, sitemap) */
export const PATHS = {
  home: { en: '/', pt: '/pt/', ja: '/ja/' },
  detective: { en: '/detective/', pt: '/pt/detetive/', ja: '/ja/detective/' },
} as const satisfies Record<string, Record<Lang, string>>;
export type PageId = keyof typeof PATHS;

export type Link = { label: string; href: string | null; text?: string };

export interface Project {
  slug: string;
  name: string;
  status: string;
  year: string;
  tags: string[];
  /** uma linha */
  line: string;
  /** métrica que falta, se houver */
  todo?: string;
  /** ASCII preview, desenhado à mão (sem copiar ninguém) */
  art: string;
  links: Link[];
}

export interface Dict {
  meta: { title: string; description: string };
  skip: string;
  tabs: { id: string; label: string }[];
  hero: { name: string; role: string; lines: string[]; hint: string; cta: string; /** chamada para o jogo do detetive */ play: string };
  about: {
    title: string;
    lines: string[];
    facts: [string, string][];
    /** texto alternativo da foto */
    portrait: string;
    /** botão que alterna a foto entre pixels e original */
    view: { photo: string; pixels: string };
  };
  now: { title: string; items: { tag: string; text: string }[] };
  stack: { title: string; items: string[] };
  contact: {
    title: string;
    text: string;
    show: string;
    copy: string;
    copied: string;
    copyFailed: string;
    /** assunto do email aberto pelo botão "fale comigo" */
    subject: string;
    links: Link[];
  };
  projects: {
    title: string;
    items: Project[];
    code: string;
    todoLink: string;
    /** instrução curta da órbita de projetos */
    hint: string;
    /** legenda do buraco negro 3D: diz o que é, para ninguém precisar adivinhar */
    hole: string;
    /** fecha o zoom de um projeto */
    close: string;
  };
  play: { title: string; text: string; quick: { cmd: string; label: string }[] };
  /** jogo diário do detetive (casos em português, servidor na VM) */
  detective: {
    title: string;
    /** nome do canal da TV com o caso do dia (o outro canal usa play.title) */
    channel: string;
    /** rótulo acessível dos botões de canal */
    channels: string;
    badge: string;
    headline: string;
    intro: string;
    /** ficha técnica do mestre: [rótulo, valor] */
    specs: [string, string][];
    langNote: string | null;
    howTitle: string;
    steps: string[];
    answersTitle: string;
    /** sim, não, irrelevante, nessa ordem, no idioma da página */
    answers: { label: string; text: string }[];
    note: string;
    play: string;
    resume: string;
    rules: string;
    /** página própria do jogo (/detective/, /pt/detetive/, /ja/detective/) */
    page: {
      title: string;
      description: string;
      /** link da landing para a página */
      open: string;
      back: string;
      ready: string;
      /** comando decorativo no topo do monitor */
      boot: string;
      you: string;
      questions: string;
      theories: string;
      best: string;
      rank: string;
      master: string;
      /** palavras apagadas na parede (decoração, reveladas pela lanterna) */
      wall: string[];
    };
  };
  footer: { built: string; privacy: string; rights: string };
  /** nome dos idiomas na barra (aria do grupo) */
  langsLabel: string;
  /** botão de pausar as animações automáticas (WCAG 2.2.2) */
  motion: { pause: string; play: string; aria: string; less: string; lessShort: string };
}

const ART = {
  assistant: String.raw`
+-- russas.ufc.br --------------+
|                               |
|  > when does enrollment open? |
|                               |
|  * retrieving [#####...] 3 doc|
|  * grounding answer           |
|                               |
|  < According to the campus    |
|    calendar page, ...         |
|                    [sources]  |
+-------------------------------+`,
  f1: String.raw`
        +---+
        | 1 |
  +---+ |   |
  | 2 | |   | +---+
  |   | |   | | 3 |
--+---+-+---+-+---+--
 grid --> features --> model
                        |
        XGBoost <-------+
        LSTM    <-------+`,
  mdp: String.raw`
  o     @         o      o
     o       o        @
  @      o      o
       o    o       o     @
   o        @    o
        o       o     o
  @         o        @   o
  max  sum d(i,j)  over |S| = m`,
  server: String.raw`
+-- nemo ------------------------+
| $ docker compose ps            |
| NAME       STATUS              |
| postgres   running (healthy)   |
| project-a  running             |
| project-b  running             |
|                                |
| mode: [beginner]  advanced     |
| ufw: active   ssh: keys only   |
+--------------------------------+`,
  turing: String.raw`
  ... +---+---+---+---+---+---+ ...
      | 1 | 0 | 1 | 1 | _ | _ |
      +---+---+---+---+---+---+
                ^
               q2
  d(q2, 1) = (q2, 1, R)
  d(q2, _) = (q3, _, L)`,
  compiler: String.raw`
  x = a + 2 * b ;
  |
  v lexer
  ID  =  ID  +  NUM  *  ID  ;
  |
  v parser
        =
       / \
      x   +
         / \
        a   *
           / \
          2   b`,
  steam: String.raw`
  +-- achievements ---------------+
  | ################....   41/52  |
  |                               |
  | [x] finish chapter 1          |
  | [x] find every relic          |
  | [ ] no-damage boss run        |
  | [ ] collect 500 coins         |
  +-------------------------------+`,
};

const en: Dict = {
  meta: {
    title: 'Kelve Cartaxo, machine learning',
    description:
      'Kelve Cartaxo, computer science student at UFC (Brazil) building machine learning systems and moving toward generative AI.',
  },
  skip: 'Skip to content',
  // mesma numeração dos blocos (0 = topo, como as janelas do tmux)
  tabs: [
    { id: 'home', label: 'home' },
    { id: 'about', label: 'about' },
    { id: 'now', label: 'now' },
    { id: 'stack', label: 'stack' },
    { id: 'contact', label: 'contact' },
    { id: 'detective', label: 'detective' },
    { id: 'projects', label: 'projects' },
  ],
  hero: {
    name: 'Kelve Cartaxo',
    role: 'CS student building machine learning systems. Heading into generative AI.',
    lines: ['Federal University of Ceará, Brazil, class of 2027', 'open to remote work'],
    hint: 'scroll to fall in',
    cta: 'get in touch',
    play: "play today's case",
  },
  about: {
    title: 'about',
    lines: [
      'Researcher at NEMO, the machine learning and optimization lab at UFC, Brazil.',
      'Computer science, graduating 2027.',
      'Python-first: I train models, explain them and ship them behind an API.',
      'Next goal: doing research in Japan.',
    ],
    facts: [
      ['based in', 'Russas, Brazil (UTC−3)'],
      ['focus', 'ML engineering, generative AI'],
      ['status', 'open to remote work'],
      ['english', 'C2 (EF SET 72/100)'],
      ['japanese', 'basic, N5 level (studying)'],
    ],
    portrait: 'Kelve Cartaxo',
    view: { photo: 'see photo', pixels: 'see pixels' },
  },
  now: {
    title: 'now',
    items: [
      { tag: 'thesis', text: 'F1 podium prediction, XGBoost vs LSTM' },
      { tag: 'research', text: 'ML for the maximum diversity problem' },
      { tag: 'building', text: 'NEMO lab server distro' },
      { tag: 'learning', text: 'MLOps, PostgreSQL' },
    ],
  },
  stack: {
    title: 'stack',
    items: ['Python', 'PyTorch', 'XGBoost', 'SHAP', 'Hugging Face', 'YOLOv8', 'ONNX', 'FastAPI', 'Docker', 'SQLite', 'Git', 'LaTeX'],
  },
  contact: {
    title: 'contact',
    text: 'Email is the fastest way to reach me.',
    show: 'show email',
    copy: 'copy',
    copied: 'copied',
    copyFailed: 'copy blocked, select the text',
    subject: 'Saw your portfolio',
    links: [
      { label: 'github', href: 'https://github.com/monteKel' },
      { label: 'linkedin', href: 'https://www.linkedin.com/in/kelvemcartaxo' },
      // TODO(kel): versões em inglês e japonês
      { label: 'cv (pt-br)', href: '/cv/kelve-cartaxo-cv-pt-br.pdf', text: 'kelve-cartaxo-cv-pt-br.pdf' },
    ],
  },
  projects: {
    title: 'projects',
    code: 'code',
    todoLink: 'TODO(kel) link',
    hint: 'click a project to zoom in, or drag the orbit',
    hole: 'a black hole, ray-traced on your GPU: its gravity bends the light of the disk around it',
    close: 'back',
    items: [
      {
        slug: 'campus-assistant',
        name: 'UFC Russas campus assistant',
        status: 'deployed',
        year: '2026',
        tags: ['RAG', 'FastAPI', 'ChromaDB', 'Gemini'],
        line: 'Chatbot that answers from the campus website, not from model memory. Runs on 2 GB, no GPU.',
        todo: 'TODO(kel): metric',
        art: ART.assistant,
        links: [{ label: 'code', href: null }],
      },
      {
        slug: 'f1-podium',
        name: 'F1 podium prediction',
        status: 'thesis',
        year: '2026',
        tags: ['XGBoost', 'LSTM', 'SHAP'],
        line: '252 races, 2014 to 2025. Can ML beat the starting grid? The gain shows up in ranking.',
        todo: 'TODO(kel): metric vs grid',
        art: ART.f1,
        links: [{ label: 'code', href: null }],
      },
      {
        slug: 'max-diversity',
        name: 'Maximum diversity, with ML',
        status: 'research',
        year: '2026',
        tags: ['graphs', 'heuristics', 'Python'],
        line: 'Picking the items that are farthest apart from each other.',
        art: ART.mdp,
        links: [],
      },
      {
        slug: 'nemo-server',
        name: 'NEMO lab server',
        status: 'prototype',
        year: '2026',
        tags: ['Ubuntu', 'Docker', 'PostgreSQL'],
        line: 'A server distro so lab members can host anything without knowing Linux.',
        art: ART.server,
        links: [],
      },
      {
        slug: 'turing-machine',
        name: 'Turing machine simulator',
        status: 'coursework',
        year: '2026',
        tags: ['TODO(kel): stack'],
        line: 'Theory of Computation project, presented in a seminar. Pair project.',
        art: ART.turing,
        links: [{ label: 'code', href: null }],
      },
      {
        slug: 'compiler',
        name: 'Compiler',
        status: 'coursework',
        year: '2026',
        tags: ['TODO(kel): stack'],
        line: 'Compilers course project. Pair project.',
        art: ART.compiler,
        links: [{ label: 'code', href: null }],
      },
      {
        slug: 'platinum-helper',
        name: 'Steam platinum helper',
        status: 'planned',
        year: 'next',
        tags: ['FastAPI', 'Docker', 'PostgreSQL'],
        line: 'Next build: a helper for finishing every achievement in a game.',
        art: ART.steam,
        links: [],
      },
    ],
  },
  play: {
    title: 'games',
    text: 'A graph puzzle to play against an algorithm, and the classic snake.',
    quick: [
      { cmd: 'play', label: 'Max-Cut' },
      { cmd: 'snake', label: 'snake' },
      { cmd: 'help', label: 'help' },
    ],
  },
  detective: {
    title: 'detective + games',
    channel: 'case of the day',
    channels: 'TV channels',
    badge: 'live',
    headline: 'One mystery a day. An AI keeps the secret.',
    intro:
      'You get a strange situation. The game master knows the whole story and answers your yes-or-no questions. Find out what happened, send your theory and make the leaderboard.',
    specs: [
      ['model', 'Llama 3.2 3B + a LoRA I trained on 200 Portuguese cases'],
      ['runs on', '1-core VM, 4-bit, no GPU'],
      ['accuracy', '96.6% on my eval set, 97.6% on English cases'],
      ['answer', '~6 s'],
    ],
    langNote: "Today's case has no English version yet, so it is in Portuguese. Ask in Portuguese.",
    howTitle: 'how to play',
    steps: [
      'Read the situation: something strange happened.',
      'Ask yes-or-no questions to find out why. Up to 40 a day.',
      'When you think you know, send your theory. You get 3 tries.',
      "Cover every key point to solve it and join the day's leaderboard.",
    ],
    answersTitle: 'how the game master answers',
    answers: [
      { label: 'yes', text: 'the story confirms it.' },
      { label: 'no', text: 'the story contradicts it, even if only one detail is wrong (place, person, reason).' },
      { label: 'irrelevant', text: "the story doesn't say, or it isn't a yes-or-no question." },
    ],
    note: 'It can only output one of these three words, so asking it for the answer gets you nowhere. It is a small model and can be wrong now and then.',
    play: 'play',
    resume: 'continue',
    rules: 'rules',
    page: {
      title: 'Daily detective case · Kelve Cartaxo',
      description:
        'A new mystery every day. A small AI model I fine-tuned keeps the secret and only answers yes, no or irrelevant. Find out what happened.',
      open: 'open the game page',
      back: 'back to the portfolio',
      ready: 'the game master is ready.',
      boot: './interrogate --today',
      you: 'your case',
      questions: 'questions',
      theories: 'theories',
      best: 'best theory',
      rank: "today's leaderboard",
      master: 'the game master',
      wall: ['clue', 'alibi', 'motive', 'witness', 'why?', 'yes', 'no', 'irrelevant', 'who?', 'when?', 'where?'],
    },
  },
  footer: {
    built: 'Built with Astro and GSAP.',
    privacy: 'No cookies, no trackers.',
    rights: '© 2026 Kelve Cartaxo',
  },
  langsLabel: 'Language',
  motion: { pause: 'pause', play: 'play', aria: 'Pause animations', less: 'less motion', lessShort: 'less motion' },
};

const pt: Dict = {
  meta: {
    title: 'Kelve Cartaxo, machine learning',
    description:
      'Kelve Cartaxo, estudante de ciência da computação na UFC construindo sistemas de machine learning e indo em direção à IA generativa.',
  },
  skip: 'Pular para o conteúdo',
  tabs: [
    { id: 'home', label: 'início' },
    { id: 'about', label: 'sobre' },
    { id: 'now', label: 'agora' },
    { id: 'stack', label: 'stack' },
    { id: 'contact', label: 'contato' },
    { id: 'detective', label: 'detetive' },
    { id: 'projects', label: 'projetos' },
  ],
  hero: {
    name: 'Kelve Cartaxo',
    role: 'Estudante de computação construindo sistemas de machine learning. Rumo à IA generativa.',
    lines: ['Universidade Federal do Ceará, turma de 2027', 'aberto a trabalho remoto'],
    hint: 'role para cair',
    cta: 'fale comigo',
    play: 'jogar o caso do dia',
  },
  about: {
    title: 'sobre',
    lines: [
      'Pesquisador no NEMO, laboratório de machine learning e otimização da UFC.',
      'Ciência da computação, formatura em 2027.',
      'Python primeiro: treino modelos, explico e coloco atrás de uma API.',
      'Próximo objetivo: fazer pesquisa no Japão.',
    ],
    facts: [
      ['local', 'Russas, Brasil (UTC−3)'],
      ['foco', 'engenharia de ML, IA generativa'],
      ['status', 'aberto a trabalho remoto'],
      ['inglês', 'C2 (EF SET 72/100)'],
      ['japonês', 'básico, nível N5 (estudando)'],
    ],
    portrait: 'Kelve Cartaxo',
    view: { photo: 'ver foto', pixels: 'ver pixels' },
  },
  now: {
    title: 'agora',
    items: [
      { tag: 'tcc', text: 'previsão de pódio na F1, XGBoost vs LSTM' },
      { tag: 'pesquisa', text: 'ML para o problema da diversidade máxima' },
      { tag: 'construindo', text: 'distro do servidor do NEMO' },
      { tag: 'estudando', text: 'MLOps, PostgreSQL' },
    ],
  },
  stack: { title: 'stack', items: en.stack.items },
  contact: {
    title: 'contato',
    text: 'Email é o jeito mais rápido de falar comigo.',
    show: 'mostrar email',
    copy: 'copiar',
    copied: 'copiado',
    copyFailed: 'cópia bloqueada, selecione o texto',
    subject: 'Vi seu portfólio',
    links: [
      { label: 'github', href: 'https://github.com/monteKel' },
      { label: 'linkedin', href: 'https://www.linkedin.com/in/kelvemcartaxo' },
      { label: 'currículo (pt-br)', href: '/cv/kelve-cartaxo-cv-pt-br.pdf', text: 'kelve-cartaxo-cv-pt-br.pdf' },
    ],
  },
  projects: {
    title: 'projetos',
    code: 'código',
    todoLink: 'TODO(kel) link',
    hint: 'clique num projeto para ver de perto, ou arraste a órbita',
    hole: 'buraco negro calculado na sua GPU: a gravidade dele curva a luz do disco em volta',
    close: 'voltar',
    items: [
      {
        ...en.projects.items[0]!,
        name: 'Assistente do campus UFC Russas',
        status: 'no ar',
        line: 'Chatbot que responde a partir do site do campus, não da memória do modelo. Roda em 2 GB, sem GPU.',
        todo: 'TODO(kel): métrica',
        links: [{ label: 'código', href: null }],
      },
      {
        ...en.projects.items[1]!,
        name: 'Previsão de pódio na F1',
        status: 'tcc',
        line: '252 corridas, de 2014 a 2025. ML supera o grid de largada? O ganho aparece no ranqueamento.',
        todo: 'TODO(kel): métrica vs grid',
        links: [{ label: 'código', href: null }],
      },
      {
        ...en.projects.items[2]!,
        name: 'Diversidade máxima, com ML',
        status: 'pesquisa',
        tags: ['grafos', 'heurísticas', 'Python'],
        line: 'Escolher os itens mais distantes entre si.',
      },
      {
        ...en.projects.items[3]!,
        name: 'Servidor do NEMO',
        status: 'protótipo',
        line: 'Uma distro de servidor para os membros do laboratório hospedarem qualquer coisa sem saber Linux.',
      },
      {
        ...en.projects.items[4]!,
        name: 'Simulador de máquina de Turing',
        status: 'disciplina',
        line: 'Projeto de Teoria da Computação, apresentado em seminário. Em dupla.',
        links: [{ label: 'código', href: null }],
      },
      {
        ...en.projects.items[5]!,
        name: 'Compilador',
        status: 'disciplina',
        line: 'Projeto da disciplina de Compiladores. Em dupla.',
        links: [{ label: 'código', href: null }],
      },
      {
        ...en.projects.items[6]!,
        status: 'planejado',
        year: 'próximo',
        line: 'Próximo projeto: um ajudante para fazer todas as conquistas de um jogo.',
      },
    ],
  },
  play: {
    title: 'jogos',
    text: 'Um quebra-cabeça de grafos para jogar contra um algoritmo, e a cobrinha clássica.',
    quick: [
      { cmd: 'play', label: 'Max-Cut' },
      { cmd: 'snake', label: 'cobrinha' },
      { cmd: 'help', label: 'help' },
    ],
  },
  detective: {
    title: 'detetive e jogos',
    channel: 'caso do dia',
    channels: 'canais da TV',
    badge: 'ao vivo',
    headline: 'Um mistério por dia. Uma IA guarda o segredo.',
    intro:
      'Você recebe uma situação estranha. O mestre sabe a história inteira e responde suas perguntas de sim ou não. Descubra o que aconteceu, mande sua teoria e entre no ranking.',
    specs: [
      ['modelo', 'Llama 3.2 3B + LoRA que treinei em 200 casos'],
      ['roda em', 'VM de 1 núcleo, 4 bits, sem GPU'],
      ['acerto', '96,6% no meu avaliador'],
      ['resposta', '~6 s'],
    ],
    langNote: null,
    howTitle: 'como jogar',
    steps: [
      'Leia a situação: algo estranho aconteceu.',
      'Faça perguntas de sim ou não para descobrir o porquê. Até 40 por dia.',
      'Quando achar que sabe, mande sua teoria. São 3 tentativas.',
      'Acerte todos os pontos essenciais para resolver e entrar no ranking do dia.',
    ],
    answersTitle: 'como o mestre responde',
    answers: [
      { label: 'sim', text: 'a história confirma.' },
      { label: 'não', text: 'a história contradiz, mesmo que só um detalhe esteja errado (lugar, pessoa, motivo).' },
      { label: 'irrelevante', text: 'a história não fala disso, ou não é uma pergunta de sim ou não.' },
    ],
    note: 'Ele só consegue escrever uma dessas três palavras, então não adianta pedir a resposta. É um modelo pequeno e pode errar de vez em quando.',
    play: 'jogar',
    resume: 'continuar',
    rules: 'regras',
    page: {
      title: 'Caso do dia, jogo do detetive · Kelve Cartaxo',
      description:
        'Um mistério novo por dia. Um modelo pequeno de IA que eu ajustei guarda o segredo e só responde sim, não ou irrelevante. Descubra o que aconteceu.',
      open: 'abrir a página do jogo',
      back: 'voltar ao portfólio',
      ready: 'o mestre está pronto.',
      boot: './interrogar --hoje',
      you: 'seu caso',
      questions: 'perguntas',
      theories: 'teorias',
      best: 'melhor teoria',
      rank: 'ranking de hoje',
      master: 'o mestre',
      wall: ['pista', 'álibi', 'motivo', 'testemunha', 'por quê?', 'sim', 'não', 'irrelevante', 'quem?', 'quando?', 'onde?'],
    },
  },
  footer: {
    built: 'Feito com Astro e GSAP.',
    privacy: 'Sem cookies, sem rastreadores.',
    rights: '© 2026 Kelve Cartaxo',
  },
  langsLabel: 'Idioma',
  motion: { pause: 'pausar', play: 'retomar', aria: 'Pausar animações', less: 'menos movimento', lessShort: 'menos mov.' },
};

const ja: Dict = {
  meta: {
    title: 'Kelve Cartaxo｜機械学習',
    description:
      'ブラジルのセアラー連邦大学（UFC）でコンピュータサイエンスを学ぶ Kelve Cartaxo のポートフォリオ。機械学習システムを開発し、生成AIの分野を目指しています。',
  },
  skip: '本文へスキップ',
  tabs: [
    { id: 'home', label: 'ホーム' },
    { id: 'about', label: '自己紹介' },
    { id: 'now', label: '現在' },
    { id: 'stack', label: '技術スタック' },
    { id: 'contact', label: '連絡先' },
    { id: 'detective', label: '探偵' },
    { id: 'projects', label: 'プロジェクト' },
  ],
  hero: {
    name: 'Kelve Cartaxo',
    role: '機械学習システムを開発する、コンピュータサイエンス専攻の学生。生成AIの分野を目指しています。',
    lines: ['ブラジル・セアラー連邦大学（UFC）、2027年卒業予定', 'リモートの仕事を募集中'],
    hint: 'スクロールして突入',
    cta: 'お問い合わせ',
    play: '今日の事件をプレイ',
  },
  about: {
    title: '自己紹介',
    lines: [
      'ブラジル・UFCの機械学習・最適化研究室 NEMO の研究者。',
      '専攻はコンピュータサイエンス、2027年卒業予定。',
      'Pythonが中心。モデルを学習させ、その判断を説明し、APIとして公開します。',
      '次の目標は、日本で研究することです。',
    ],
    facts: [
      ['拠点', 'ブラジル、Russas（UTC−3）'],
      ['専門', '機械学習エンジニアリング、生成AI'],
      ['状況', 'リモートの仕事を募集中'],
      ['英語', 'C2（EF SET 72/100）'],
      ['日本語', '初級（N5程度・勉強中）'],
    ],
    portrait: 'Kelve Cartaxo',
    view: { photo: '写真を見る', pixels: 'ピクセルで見る' },
  },
  now: {
    title: '現在の取り組み',
    items: [
      { tag: '卒業研究', text: 'F1の表彰台予測、XGBoost vs LSTM' },
      { tag: '研究', text: '最大多様性問題への機械学習の応用' },
      { tag: '開発中', text: 'NEMO研究室のサーバー用ディストリビューション' },
      { tag: '学習中', text: 'MLOps、PostgreSQL' },
    ],
  },
  stack: { title: '技術スタック', items: en.stack.items },
  contact: {
    title: '連絡先',
    text: 'メールがいちばん早い連絡手段です。',
    show: 'メールアドレスを表示',
    copy: 'コピー',
    copied: 'コピーしました',
    copyFailed: 'コピーできませんでした。テキストを選択してください',
    subject: 'ポートフォリオを拝見しました',
    links: [
      { label: 'github', href: 'https://github.com/monteKel' },
      { label: 'linkedin', href: 'https://www.linkedin.com/in/kelvemcartaxo' },
      { label: 'CV (pt-br)', href: '/cv/kelve-cartaxo-cv-pt-br.pdf', text: 'kelve-cartaxo-cv-pt-br.pdf' },
    ],
  },
  projects: {
    title: 'プロジェクト',
    code: 'コード',
    todoLink: 'TODO(kel) link',
    hint: 'プロジェクトをクリックで拡大、ドラッグで軌道を回せます',
    hole: 'GPUでレイトレーシングしたブラックホール。重力が周りの円盤の光を曲げています',
    close: '戻る',
    items: [
      {
        ...en.projects.items[0]!,
        name: 'UFC Russas キャンパスアシスタント',
        status: '運用中',
        line: 'モデルの記憶ではなく、キャンパスのWebサイトをもとに回答するチャットボット。GPUなし・2 GBの環境で動作。',
        todo: 'TODO(kel): 指標',
        links: [{ label: 'コード', href: null }],
      },
      {
        ...en.projects.items[1]!,
        name: 'F1表彰台予測',
        status: '卒業研究',
        line: '2014〜2025年の252レース。機械学習はスタート順位による予想を超えられるのか。差が出るのはランキングの精度。',
        todo: 'TODO(kel): グリッドとの比較指標',
        links: [{ label: 'コード', href: null }],
      },
      {
        ...en.projects.items[2]!,
        name: '最大多様性問題 × 機械学習',
        status: '研究',
        tags: ['グラフ', 'ヒューリスティクス', 'Python'],
        line: '互いに最も離れた要素の組を選ぶ問題。',
      },
      {
        ...en.projects.items[3]!,
        name: 'NEMO研究室サーバー',
        status: 'プロトタイプ',
        line: 'Linuxを知らなくても、研究室のメンバーが何でもホストできるサーバー用ディストリビューション。',
      },
      {
        ...en.projects.items[4]!,
        name: 'チューリングマシン・シミュレーター',
        status: '授業課題',
        line: '計算理論の授業プロジェクト。セミナーで発表。ペアで制作。',
        links: [{ label: 'コード', href: null }],
      },
      {
        ...en.projects.items[5]!,
        name: 'コンパイラ',
        status: '授業課題',
        line: 'コンパイラの授業プロジェクト。ペアで制作。',
        links: [{ label: 'コード', href: null }],
      },
      {
        ...en.projects.items[6]!,
        status: '計画中',
        year: '近日',
        line: '次に作るもの：ゲームの実績をすべて解除するための支援ツール。',
      },
    ],
  },
  play: {
    title: 'ゲーム',
    text: 'アルゴリズムと対戦するグラフパズルと、定番のスネーク。',
    quick: [
      { cmd: 'play', label: 'Max-Cut' },
      { cmd: 'snake', label: 'スネーク' },
      { cmd: 'help', label: 'help' },
    ],
  },
  detective: {
    title: '探偵とゲーム',
    channel: '今日の事件',
    channels: 'テレビのチャンネル',
    badge: 'ライブ',
    headline: '毎日ひとつの謎。秘密を知るのはAIだけ。',
    intro:
      '奇妙な状況が示されます。ゲームマスターは真相をすべて知っていて、「はい／いいえ」で答えられる質問に答えます。何が起きたのかを突き止め、推理を送って、ランキング入りを目指そう。',
    specs: [
      ['モデル', 'ポルトガル語の事件200件で自分で学習させたLoRA付きLlama 3.2 3B'],
      ['実行環境', '1コアのVM、4ビット、GPUなし'],
      ['正解率', '自作の評価で96.6%、日本語の事件で91.1%'],
      ['応答', '約6秒'],
    ],
    langNote: '今日の事件にはまだ日本語版がないため、ポルトガル語です。質問もポルトガル語でどうぞ。',
    howTitle: '遊び方',
    steps: [
      '状況を読む：何か奇妙なことが起きた。',
      '「はい／いいえ」で答えられる質問で、理由を探る。1日40回まで。',
      'わかったと思ったら推理を送る。チャンスは3回。',
      '重要ポイントをすべて当てれば解決。その日のランキングに載ります。',
    ],
    answersTitle: 'ゲームマスターの答え方',
    answers: [
      { label: 'はい', text: '物語がそれを裏づけている。' },
      { label: 'いいえ', text: '物語と矛盾している。場所・人物・理由など、ひとつの点が違うだけでも「いいえ」。' },
      { label: '関係ない', text: '物語に書かれていない、または「はい／いいえ」で答えられない質問。' },
    ],
    note: 'この3つの言葉しか出力できないので、答えを聞き出そうとしても無駄です。小さなモデルなので、ときどき間違えることもあります。',
    play: 'プレイ',
    resume: '続ける',
    rules: 'ルール',
    page: {
      title: '今日の事件・探偵ゲーム · Kelve Cartaxo',
      description:
        '毎日新しいミステリー。私がファインチューニングした小さなAIモデルが秘密を守り、「はい」「いいえ」「関係ない」だけで答えます。何が起きたのか突き止めよう。',
      open: 'ゲーム専用ページを開く',
      back: 'ポートフォリオに戻る',
      ready: 'ゲームマスターの準備ができました。',
      boot: './interrogate --today',
      you: 'あなたの事件',
      questions: '質問',
      theories: '推理',
      best: '最高の推理',
      rank: '今日のランキング',
      master: 'ゲームマスター',
      wall: ['手がかり', 'アリバイ', '動機', '証人', 'なぜ？', 'はい', 'いいえ', '関係ない', '誰？', 'いつ？', 'どこ？'],
    },
  },
  footer: {
    built: 'Astro と GSAP で制作。',
    privacy: 'Cookie もトラッカーも使っていません。',
    rights: '© 2026 Kelve Cartaxo',
  },
  langsLabel: '言語',
  motion: { pause: '停止', play: '再生', aria: 'アニメーションを停止', less: '動きを減らす', lessShort: '動きを減らす' },
};

export const content: Record<Lang, Dict> = { en, pt, ja };
