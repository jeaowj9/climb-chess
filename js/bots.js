// first = what it opens with as White; book = lines it knows with either colour.
// maia = strength given to the human-like model (Lichess scale); temp = how loosely it picks; style = nudges toward habits.
export const BOTS = [
  { id: 'pip', name: 'Pip', level: 400, maia: 600, temp: 1.08, color: '#D98A3D', blurb: 'Moves fast and forgets half the board.', tests: 'Taking free pieces', tip: 'Before every move, look for anything of Pip’s that nobody is guarding.', style: { pawns: .3 } },
  { id: 'marge', name: 'Marge', level: 500, maia: 700, temp: 1.0, color: '#B94E28', blurb: 'Brings the queen out early and hunts for Scholar’s Mate.', tests: 'King safety in the opening', tip: 'Guard f7 (or f2), then gain time by attacking the queen while you develop.', style: { queen: .7, check: .5, attack: .3 },
    first: ['e4'], book: ['e4 e5 Qh5 Nc6 Bc4', 'e4 e5 Bc4 Nc6 Qh5', 'e4 e5 Bc4 Nf6 Qf3', 'e4 e5 Qf3 Nc6 Bc4', 'e4 c5 Bc4 e6 Qf3', 'e4 e5 Nc3 Qh4', 'e4 e5 Nf3 Qf6', 'd4 e5'] },
  { id: 'tariq', name: 'Tariq', level: 600, maia: 850, temp: 1.0, color: '#7A6A4F', blurb: 'Swaps everything off as soon as possible.', tests: 'Counting captures and endings', tip: 'Count attackers and defenders before you agree to a trade.', style: { trade: 1.1, capture: .3 } },
  { id: 'dot', name: 'Dot', level: 700, maia: 950, temp: 1.0, color: '#3E8E7E', blurb: 'Loves knights and jumps at any fork.', tests: 'Spotting forks before they land', tip: 'Ask where each knight can land next, not just where it is now.', style: { knights: .5, check: .3 },
    first: ['e4'], book: ['e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', 'e4 e5 Nc3 Nf6 Nf3 Nc6', 'e4 e5 Nf3 Nf6', 'd4 d5 Nc3', 'e4 e5 Nf3 Nc6 Bc4 Nd4'] },
  { id: 'bruno', name: 'Bruno', level: 800, maia: 1050, temp: 1.0, color: '#A33B3B', blurb: 'Throws everything at your king, sound or not.', tests: 'Defending without panic', tip: 'Castle early, trade the attackers, and take what is offered once you’ve checked it.', style: { attack: .6, check: .5 },
    first: ['e4'], book: ['e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', 'e4 e5 f4 exf4 Nf3', 'e4 e5 Nf3 Nc6 Bc4 Bc5 Ng5', 'e4 e5 Nc3 Nf6 f4 exf4', 'd4 d5 Bf4'] },
  { id: 'ines', name: 'Ines', level: 900, maia: 1150, temp: .95, color: '#4F6FA8', blurb: 'Sets up the same solid wall every game.', tests: 'Making a plan in quiet positions', tip: 'Find your worst piece and improve it. Then look for a pawn break.', style: {},
    first: ['d4'], book: ['d4 d5 Bf4 Nf6 e3', 'd4 Nf6 Bf4 d5 e3', 'e4 e6 d4 d5', 'e4 c6 d4 d5', 'e4 e6 Nc3 d5'] },
  { id: 'callum', name: 'Callum', level: 1000, maia: 1250, temp: .95, color: '#6B8E3D', blurb: 'Will grab any pawn you leave lying around.', tests: 'Punishing greed', tip: 'When Callum’s queen goes pawn hunting, develop with threats.', style: { grab: .6 },
    first: ['e4'], book: ['e4 d5 exd5 Qxd5', 'e4 c5', 'e4 e5 Nf3 Nf6 Nxe5', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3'] },
  { id: 'wren', name: 'Wren', level: 1100, maia: 1350, temp: .9, color: '#8A5FA8', blurb: 'Quietly improves every piece until you crack.', tests: 'Pawn structure and patience', tip: 'Don’t push pawns without a reason. Every push leaves a square behind.', style: {},
    first: ['d4', 'c4'], book: ['d4 d5 c4 e6 Nc3', 'd4 d5 c4 c6', 'c4 e5 Nc3', 'e4 e5 Nf3 Nc6 Bb5'] },
  { id: 'magda', name: 'Magda', level: 1200, maia: 1500, temp: .85, color: '#17302B', blurb: 'Good at everything. Beat Magda and you’re ready.', tests: 'The lot', tip: 'Play your openings, check every move, and wait for the mistake.', style: {} },
];
export const botById = id => BOTS.find(b => b.id === id);
