const say = (fen, text, o = {}) => ({ t: 'say', fen, text, ...o });
const find = (fen, text, sol, o = {}) => ({ t: 'find', fen, text, sol: sol.split(' '), ...o });          // any one of these
const line = (fen, text, seq, o = {}) => ({ t: 'line', fen, text, seq: seq.split(' '), ...o });          // yours, theirs, yours...
const quiz = (fen, text, opts, a, why, o = {}) => ({ t: 'quiz', fen, text, opts, ans: a, why, ...o });
const tap = (fen, text, sq, why, o = {}) => ({ t: 'tap', fen, text, sq: sq.split(' '), why, ...o });
const demo = (fen, text, m, o = {}) => ({ t: 'demo', fen, text, m, ...o });                              // move{comment}
const drill = (theme, n, lo = 400, hi = 900) => ({ t: 'drill', theme, n, lo, hi });
const safe = n => ({ t: 'safe', n });
const loose = n => ({ t: 'loose', n });
const op = id => ({ t: 'op', id });
const play = (fen, goal, text, o = {}) => ({ t: 'play', fen, goal, text, ...o });
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const UNITS = [
{ id: 'u1', name: 'Stop giving pieces away', goal: 'Cut out one-move blunders', why: 'You leave pieces hanging 51 times per 1,000 moves. Players at your rating do it 46 times. This is the fastest way to gain points.', test: ['safe', 'hangingPiece'], lessons: [
  { id: 'l1', name: 'Is it safe there?', steps: [
    say('r1bqkb1r/pppp1pp1/2n2n1p/4p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5', 'You already find free pieces better than most players at your level: 88% of them, against 78%. The leak is at the other end. You leave your own there.\n\nThe cure is one question, asked **before** you let go of a piece: **if I put it here, what can take it?**'),
    quiz('r1bqkb1r/pppp1pp1/2n2n1p/4p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5', 'You fancy Ng5 to attack f7. Is g5 safe?', ['Yes, my bishop on c1 guards it', 'No, the h6 pawn takes it'], 1, 'The pawn takes the knight and you only get a pawn back. A guard doesn’t help when the attacker is worth less than your piece.', { a: [['f3', 'g5', 'key'], ['h6', 'g5', 'bad']] }),
    quiz('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP4/PPP2PPP/R1BQK1NR w KQkq - 1 5', 'How about Nd5 here?', ['Safe. If they take, I take back evenly', 'Not safe. I lose a knight'], 0, 'Only their knight can take. You take back with the pawn or bishop, so it’s knight for knight.', { a: [['c3', 'd5', 'key'], ['f6', 'd5', 'bad'], ['e4', 'd5', 'good']] }),
    find('r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4', 'The a6 pawn has just attacked your bishop. Make a move that doesn’t lose it.', 'Ba4 Bxc6 Bc4 Be2', { hint: 'Move it to a square no black piece can reach, or trade it for the knight.', why: 'Moving away or trading are both fine. Ignoring it isn’t.' }),
    say('r1bqkb1r/pppp1pp1/2n2n1p/4p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5', 'Next you’ll see moves from real games. Half of them are fine. Half lose something.\n\nFor each one, picture the move being played, then look for their best capture or check.'),
    safe(6) ] },
  { id: 'l2', name: 'Count before you capture', steps: [
    say('6k1/5ppp/4p3/3n4/8/2N5/3R1PPP/3R2K1 w - - 0 1', 'When several pieces aim at one square, count them.\n\n**Attackers:** knight on c3 and both rooks. Three.\n**Guards:** the e6 pawn. One.\n\nYou can take when you have more attackers than they have guards. Start with your **cheapest** piece.', { a: [['c3', 'd5', 'good'], ['d2', 'd5', 'good'], ['e6', 'd5', 'bad']] }),
    find('6k1/5ppp/4p3/3n4/8/2N5/3R1PPP/3R2K1 w - - 0 1', 'Win something on d5. Which piece goes first?', 'Nxd5', { hint: 'Cheapest attacker first.', why: 'Knight for knight, then your rook picks up the pawn that took back. Taking with a rook first would cost you the rook.' }),
    quiz('6k1/5ppp/2p1p3/3n4/8/2N5/3R1PPP/3R2K1 w - - 0 1', 'Now two pawns guard d5. You have three attackers. After Nxd5 exd5, should a rook take on d5 too?', ['Yes, three beats two', 'No, the c6 pawn would take my rook'], 1, 'Counting heads isn’t enough. The next capture gives a rook for a pawn. Swap knights and stop.', { a: [['c6', 'd5', 'bad']] }),
    quiz('r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 0 6', 'Bxf7+ comes with check. Good idea?', ['Yes, it exposes the king', 'No, it gives a bishop for a pawn'], 1, 'The king takes the bishop and nothing follows. A check only matters if it leads somewhere.', { a: [['c4', 'f7', 'key'], ['e8', 'f7', 'bad']] }),
    drill('hangingPiece', 5) ] },
  { id: 'l3', name: 'What did that move do?', steps: [
    say('r1b1k1nr/pppp1ppp/2n2q2/2b1p3/2B1P3/2NP4/PPP2PPP/R1BQK1NR w KQkq - 3 5', 'After every move they make, ask what changed. Then check three things in this order:\n\n1. **Checks** they could give next\n2. **Captures** they could make next\n3. **Threats** to your king or queen'),
    quiz('r1b1k1nr/pppp1ppp/2n2q2/2b1p3/2B1P3/2NP4/PPP2PPP/R1BQK1NR w KQkq - 3 5', 'Black’s queen has just come to f6. What is Black threatening?', ['Qxf2 checkmate', 'Winning the c4 bishop', 'Nothing yet'], 0, 'Queen and bishop both aim at f2, and only your king guards it. Qxf2 is mate.', { a: [['f6', 'f2', 'bad'], ['c5', 'f2', 'bad']] }),
    find('r1b1k1nr/pppp1ppp/2n2q2/2b1p3/2B1P3/2NP4/PPP2PPP/R1BQK1NR w KQkq - 3 5', 'Stop the mate with a useful move.', 'Nf3 Qd2 Qe2 Qf3 Be3 Nh3 f4', { best: 'Nf3', hint: 'Can you develop a piece onto the f-file?', why: 'Nf3 is the natural answer. It blocks the queen, develops, and gets you ready to castle.' }),
    quiz('r1bqkb1r/2pp1ppp/p1n2n2/1p2p3/B3P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 6', 'Black just played ...b5. What did that move do?', ['It attacks my bishop on a4', 'It threatens to castle', 'It attacks e4'], 0, 'Pawns attack diagonally. A pawn move that touches a piece is always worth a look.', { a: [['b5', 'a4', 'bad']] }),
    find('r1bqkb1r/2pp1ppp/p1n2n2/1p2p3/B3P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 6', 'Save the bishop and keep it useful.', 'Bb3', { hint: 'Which square keeps it aimed at f7?', why: 'On b3 it’s safe and points at f7.' }),
    safe(6) ] },
  { id: 'l4', name: 'Loose pieces drop off', steps: [
    say('r2q1rk1/1bp2ppp/p1np4/1pb1p3/4P1n1/1BNP1N1P/PPP2PP1/R1BQ1RK1 w - - 0 10', 'A **loose** piece is one that nothing guards. It’s not lost yet, but most tactics work because something was loose.\n\nGet into the habit of scanning for them on both sides.'),
    tap('r2q1rk1/1bp2ppp/p1np4/1pb1p3/4P1n1/1BNP1N1P/PPP2PP1/R1BQ1RK1 w - - 0 10', 'Tap both loose black pieces.', 'b7 g4', 'Nothing guards the bishop on b7 or the knight on g4. The others all have a guard.'),
    find('r2q1rk1/1bp2ppp/p1np4/1pb1p3/4P1n1/1BNP1N1P/PPP2PP1/R1BQ1RK1 w - - 0 10', 'One of them is free right now. Take it.', 'hxg4', { hint: 'A pawn can do it.', why: 'A knight for nothing.' }),
    loose(5), drill('hangingPiece', 4, 500, 1000) ] },
  { id: 'l5', name: 'Don’t move the guard', steps: [
    say('4r1k1/pp3ppp/8/8/4N3/3Q4/PP3PPP/6K1 w - - 0 1', 'Most hung pieces weren’t moved to a bad square. They were left behind when their **guard** moved away.\n\nHere the queen guards the knight on e4 from the rook. Before you move any piece, ask what it was looking after.', { a: [['e8', 'e4', 'bad'], ['d3', 'e4', 'good']] }),
    quiz('4r1k1/pp3ppp/8/8/4N3/3Q4/PP3PPP/6K1 w - - 0 1', 'Which queen move loses the knight?', ['Qf3', 'Qc3', 'Qe3'], 1, 'From c3 the queen no longer reaches e4, so the rook takes the knight.', { m: { e4: 'key' } }),
    find('4r1k1/pp3ppp/8/8/4N3/3Q4/PP3PPP/6K1 w - - 0 1', 'Now find a safe move that leaves the knight guarded and gives your king some air.', 'h3 f3 g3 h4 Qf3 Qe3 Qc2 Qd4 Qb1 g4 Kf1 f4', { best: 'f3', hint: 'A small pawn move near your king.', why: 'The knight stays guarded and your king gets an escape square. f3 does both jobs at once.' }),
    safe(8) ] },
  { id: 'l6', name: 'Slow down: you have the time', steps: [
    say(START, 'This may be the cheapest gain in the whole course.\n\nWhen you lose a 10-minute game, you typically have **7 minutes left**. In 155 of your 178 losses you still had more than 4.\n\nYou aren’t short of time. You’re short of checks.'),
    quiz(START, 'A 10-minute game lasts about 35 moves. How long can you spend on each and still be safe?', ['About 5 seconds', 'About 15 seconds', 'About a minute'], 1, '15 seconds a move for 35 moves is under 9 minutes. A safety check takes about 10.'),
    quiz('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R b KQkq - 5 4', 'When should you slow down the most?', ['On the first three moves', 'When pieces can capture each other', 'Only near the end'], 1, 'As soon as pieces touch, one move can decide the game. Play the opening quickly and spend your time here.', { side: 'b' }),
    say(START, '**Your target:** finish your next five games with less than 3 minutes on the clock. Win or lose, that’s a success.\n\nThe Progress tab shows your average once you fetch your games.'),
    safe(5) ] },
] },
{ id: 'u2', name: 'Keep your king alive', goal: 'Stop walking into mate', why: 'You allow checkmate 11.7 times per 1,000 moves against 8.6 for your peers. That’s your biggest gap in tactics.', test: ['defend', 'mateIn1', 'backRankMate'], lessons: [
  { id: 'l1', name: 'Castle and keep the wall', steps: [
    say('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 5 5', 'Castle by about move 8. After that, the three pawns in front of your king are a wall. Every push makes a hole you can never fill.'),
    find('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 5 5', 'Get your king safe. (Move the king two squares.)', 'O-O', { hint: 'Tap the king on e1, then g1.', why: 'The king is tucked away and the rook joins in.' }),
    quiz('r1bq1rk1/ppp2pp1/2np1n1p/2b1p3/2B1P2B/2NP1N2/PPP2PPP/R2Q1RK1 b - - 1 8', 'You’re Black. The bishop pins your knight. Should you play ...g5 to chase it?', ['Yes, it breaks the pin', 'Usually no, it rips open my king'], 1, 'After ...g5, White can even give the knight on g5 for two pawns and a big attack. ...Be7 or ...Be6 is calmer.', { side: 'b', a: [['g7', 'g5', 'bad']] }),
    quiz('r2q1rk1/ppp2ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPP2PPP/R2Q1RK1 w - - 4 8', 'Which of these is the least healthy move for your king?', ['h3', 'g4', 'Re1'], 1, 'h3 is a small push you can live with. g4 opens the diagonal and the file around your king.', { m: { g1: 'key' } }),
    drill('mateIn1', 4) ] },
  { id: 'l2', name: 'The back rank', steps: [
    find('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'Black’s king is shut in by its own pawns. Finish the game.', 'Rd8#', { hint: 'Go all the way to the last rank.', why: 'Its own wall stops the king escaping. This is the back-rank mate.' }),
    quiz('3r2k1/5ppp/8/8/8/1P6/P1R2PPP/6K1 w - - 0 1', 'Now it’s your king in the box. What is Black threatening?', ['Rd1+ and mate', 'Rd2 winning a pawn', 'Nothing'], 0, 'After Rd1+ your rook can only block on c1, and that just delays it a move.', { a: [['d8', 'd1', 'bad']] }),
    find('3r2k1/5ppp/8/8/8/1P6/P1R2PPP/6K1 w - - 0 1', 'Make an escape square so it can’t happen.', 'h3 g3 h4 g4 f3 f4', { best: 'h3', hint: 'Push a pawn in front of your king one square.', why: 'One quiet pawn move and the threat is gone for the rest of the game. Do it when the rooks are still on and you have a spare move.' }),
    line('3rr1k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1', 'One rook guards the other. You can still break in. Find both moves.', 'Qxd8 Rxd8 Rxd8#', { hint: 'You have two pieces on the d-file. They have one guard.', why: 'Give the queen, get the king.' }),
    drill('backRankMate', 6) ] },
  { id: 'l3', name: 'Early queen raids', steps: [
    demo(START, 'Scholar’s Mate, the trap everyone meets. Watch it land.', 'e4{White opens up the queen and bishop.} e5 Bc4{Aiming at f7, which only the king guards.} Nc6 Qh5{Two pieces on f7 now.} Nf6{A natural move, and it loses at once. It attacks the queen but forgets f7.} Qxf7#{Checkmate.}', { side: 'b' }),
    find('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'Your move as Black. Stop Qxf7 mate.', 'g6 Qe7 Qf6', { side: 'b', best: 'g6', hint: 'Block the queen’s path and attack her at the same time.', why: '...g6 blocks and gains time. ...Qe7 also holds.' }),
    find('r1bqkbnr/pppp1p1p/2n3p1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 1 4', 'The queen drops back and threatens f7 again. Block it.', 'Nf6 Qf6 Qe7 f5 Nh6', { side: 'b', best: 'Nf6', hint: 'Develop a piece to the f-file.', why: 'Now you’re ahead. Their queen has moved twice and you have two knights out.' }),
    say('r1bqk2r/ppppbp1p/2n2np1/4p3/2B1P3/2N2Q2/PPPP1PPP/R1B1K1NR w KQkq - 4 6', 'The rule for every early queen: **guard first, then develop with attacks on her.** Each time she moves, you gain a move.\n\nMarge in the Play tab does this every game. Go and practise on them.'),
    op('b-scholars') ] },
  { id: 'l4', name: 'Shapes that mean danger', steps: [
    find('5rk1/ppp2ppp/8/7Q/8/3B4/PPP2PPP/6K1 w - - 0 1', 'Queen in front, helper behind. This is the most common mate there is. Play it.', 'Qxh7#', { hint: 'Your bishop guards h7.', why: 'The king can’t take because the bishop guards the queen.' }),
    find('r1b2rk1/ppp2ppp/8/7Q/8/3B4/PPP2PPP/6K1 b - - 0 1', 'Now you’re on the other side of it, as Black. Stop the mate.', 'g6 h6 f5', { side: 'b', best: 'g6', hint: 'Block the diagonal, guard h7, or make room to run.', why: '...g6 and ...f5 block the bishop. ...h6 also works because the queen has no h7 pawn to take.' }),
    find('6k1/5p1p/5BpQ/8/8/8/5PPP/6K1 w - - 0 1', 'Another shape. Holes on the dark squares and a bishop on f6.', 'Qg7#', { hint: 'The square right next to the king.', why: 'This is why ...g6 needs a bishop on g7 to fill the holes.' }),
    find('r5k1/5ppp/8/6N1/8/7Q/5PPP/6K1 w - - 0 1', 'Queen and knight now. Find the strongest move.', 'Qxh7+', { hint: 'The same idea, with the knight as helper.', why: 'The knight guards h7. The king slips to f8, and then Qh8+ wins the rook on a8.' }),
    quiz('r4rk1/ppp2ppp/3b4/8/7q/2P5/PP1N1PP1/R2Q1RK1 w - - 0 1', 'You’re White. Which black pieces are lined up against your king?', ['Queen on h4 and bishop on d6, both hitting h2', 'Just the queen', 'The rook on f8'], 0, 'When two pieces point at one square beside your king, stop and deal with it. That’s the alarm bell.', { a: [['h4', 'h2', 'bad'], ['d6', 'h2', 'bad']] }),
    drill('mateIn1', 5, 500, 900) ] },
  { id: 'l5', name: 'Four ways to stop a mate', steps: [
    say('r4rk1/ppp2ppp/3b4/8/7q/2P5/PP1N1PP1/R2Q1RK1 w - - 0 1', 'When mate is threatened, try these in order:\n\n1. **Take** the attacker\n2. **Guard** the mating square with a gain\n3. **Block** the line\n4. **Run**, or make room to run\n\nThe best answer usually also hits something.'),
    find('r4rk1/ppp2ppp/3b4/8/7q/2P5/PP1N1PP1/R2Q1RK1 w - - 0 1', 'Black threatens Qh2 mate. Find the best defence.', 'Nf3 g3', { best: 'Nf3', hint: 'Which piece can guard h2 and hit h4?', why: 'It guards h2 and attacks the queen. You gain a move while defending.' }),
    find('6k1/5ppp/8/8/8/2q5/5PPP/3R2K1 b - - 0 1', 'You’re Black. White threatens Rd8 mate. You have a queen. What’s the calmest answer?', 'h6 g6 h5 Kf8 g5 f6 f5 Qf6 Qc8 Qa5 Qc7', { side: 'b', best: 'h6', hint: 'An escape square ends the problem for good.', why: 'Covering d8 works too, but an escape square means you never have to think about it again.' }),
    drill('defend', 5, 600, 1200) ] },
] },
{ id: 'u5', name: 'Your openings, properly', goal: 'Reach move 10 with a good position', why: 'In your last 120 rapid games, your first big mistake typically came on move 6. These lessons cover the ideas. The Openings tab drills the moves until they stick.', test: ['openings'], lessons: [
  { id: 'l1', name: 'Three jobs in the first ten moves', steps: [
    say('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 5 5', '1. A pawn in the **centre**\n2. Knights and bishops **out**, each moved once\n3. King **castled**\n\nWhen you don’t know the theory, do the next job on the list.'),
    quiz('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Which second move does no job at all?', ['Nc3', 'Nf3', 'h4'], 2, 'It doesn’t touch the centre, develop or help you castle.'),
    quiz('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'You could play Ng5, moving the same knight twice to attack f7. When is that OK?', ['Whenever it attacks something', 'Only if it wins something against best play', 'Never'], 1, 'Moving a piece twice costs a move. That’s fine if it pays. If they have a good answer, you’ve lost time.'),
    find('rnbqkb1r/ppp2ppp/4pn2/3p4/3P4/4PN2/PPP2PPP/RNBQKB1R w KQkq - 0 4', 'Pick a move that does one of the three jobs.', 'Bd3 Be2 Nbd2 Nc3 c4 Bb5+', { best: 'Bd3', hint: 'You want to castle. What’s in the way?', why: 'The bishop comes out and castling is next.' }) ] },
  { id: 'l2', name: 'The Vienna plan', steps: [
    say('rnbqkb1r/pppp1ppp/5n2/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 2 3', 'You already play 2.Nc3. Here’s what it’s for. The plan is always the same:\n\n**f4, Nf3, d4 or d3, castle.** Your rook lands on the f-file, pointing at f7.\n\nUntil now you’ve played 3.Nf3 here every time. In 17 games it has scored 29%, because it blocks your own f-pawn.', { a: [['f2', 'f4', 'good']] }),
    find('rnbqkb1r/pppp1ppp/5n2/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 2 3', 'Start the plan.', 'f4', { hint: 'Hit e5 with a pawn.', why: 'If they take, your e-pawn runs forward and kicks the knight.' }),
    find('rnbqkb1r/pppp1ppp/5n2/8/4Pp2/2N5/PPPP2PP/R1BQKBNR w KQkq - 0 4', 'They took the bait. Punish it.', 'e5', { hint: 'Attack the knight.', why: 'It has to go back to g8, or they lose something.' }),
    op('v-accept'), op('v-d5') ] },
  { id: 'l3', name: 'Beating the French and friends', steps: [
    say('rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3', 'You’ve won 35% against the French. The cure is to take away what French players like: a locked centre.\n\nSwap on d5. Now it’s an open game where your development counts.', { a: [['e4', 'd5', 'good']] }),
    op('w-french'), op('w-caro'), op('w-scandi') ] },
  { id: 'l4', name: 'Black against the Italian', steps: [
    say('r1bq1rk1/1pp2ppp/p1np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQR1K1 w - - 0 8', 'You’ve won 32% in the Italian even though your opening accuracy is above average. Two fixes. First, play **3...Bc5**. You nearly always play 3...Nf6, which allows the Fried Liver. Second, know what to do next.\n\nHere’s the plan: **...a6, ...Ba7, ...h6, ...Re8, then ...d5** when every piece supports it.', { side: 'b', a: [['c5', 'a7', 'good'], ['d6', 'd5', 'key']] }),
    op('b-italian'), op('b-italian-d4'),
    quiz('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', 'Why do we play ...Bc5 here instead of ...Nf6?', ['It wins a pawn', 'It keeps the queen’s eye on g5, so there’s no Fried Liver', 'It’s the only legal developing move'], 1, 'With the queen covering g5, a knight landing there is just taken.', { side: 'b', a: [['d8', 'g5', 'good']] }) ] },
  { id: 'l5', name: 'Black against 1.d4', steps: [
    say('rnbqkb1r/ppp2ppp/4pn2/3p4/3P1B2/4PN2/PPP2PPP/RN1QKB1R b KQkq - 0 4', 'One set-up for everything: **d5, Nf6, e6, Be7 or Bd6, castle, then ...c5.**\n\nThe move people forget is ...c5. Without it you’re safe but squashed.', { side: 'b', a: [['c7', 'c5', 'good']] }),
    op('d-london'), op('d-qg') ] },
] },
{ id: 'u3', name: 'Finish the game', goal: 'Know the mates on sight', why: 'You find about half the checkmates you’re offered. A few patterns cover most of them.', test: ['mateIn1', 'mateIn2'], lessons: [
  { id: 'l1', name: 'Ladder mate', steps: [
    demo('8/8/8/4k3/8/8/R7/1R4K1 w - - 0 1', 'Two rooks, or rook and queen, push the king back one rank at a time.', 'Rb4{One rook fences off the fourth rank.} Kd5 Ra5+{The other gives check. The king must step back.} Kc6 Rh4{Too close to the king? Swing to the far side.} Kb6 Rg5{Both rooks are out of reach.} Kc6 Rh6+{Now climb. Check.} Kd7 Rg7+{Next rung.} Ke8 Rh8#{Top of the ladder.}'),
    find('4k3/R7/8/8/8/8/8/1R4K1 w - - 0 1', 'Finish it.', 'Rb8#', { hint: 'One rook holds the seventh rank already.', why: 'One guards the row below, the other gives the check.' }),
    play('8/8/8/4k3/8/8/R7/1R4K1 w - - 0 1', 'mate', 'Your turn. Mate with two rooks. Swing away whenever the king gets close.') ] },
  { id: 'l2', name: 'King and queen mate', steps: [
    say('8/8/8/8/3k4/8/1Q6/4K3 w - - 0 1', 'The queen can’t do it alone.\n\n1. Keep her a **knight’s move** away from the king. The box shrinks as the king moves.\n2. When the king is on the edge, **stop** and bring your own king.\n3. Mate with your king close by.'),
    find('7k/8/5K2/8/8/8/6Q1/8 w - - 0 1', 'Your king is close enough. Mate in one, but take care.', 'Qg7#', { hint: 'Right next to the king, guarded by yours.', why: 'Your king guards the queen, so it’s mate. Qg6 would have been stalemate.' }),
    play('8/8/8/8/3k4/8/6Q1/4K3 w - - 0 1', 'mate', 'Now do the whole thing.') ] },
  { id: 'l3', name: 'Stalemate: don’t throw it away', steps: [
    quiz('k7/8/1Q6/8/8/8/8/K7 b - - 0 1', 'It’s Black’s turn. What’s the result?', ['Checkmate', 'Stalemate, a draw', 'Black can still move'], 1, 'The king isn’t in check but has nowhere to go. That’s a draw, even a queen up.'),
    find('7k/8/6K1/8/8/8/8/5Q2 w - - 0 1', 'One queen move wins. Another draws on the spot.', 'Qf8#', { hint: 'Give check. If it isn’t check, count their moves.', why: 'Qf7 would leave Black no legal move and no check. When you’re far ahead, ask: **if this isn’t check, what can they still move?**' }),
    quiz('8/8/8/8/8/5k2/7p/7K b - - 0 1', 'Black is a pawn from winning. What happens after ...Kg3?', ['Black wins next move', 'Stalemate'], 1, 'White’s king has no legal move and isn’t in check. The same trick can save you when you’re losing.', { side: 'b' }),
    drill('mateIn1', 5, 500, 1000) ] },
  { id: 'l4', name: 'Mate in two', steps: [
    say('3rr1k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1', 'Look at **every check**, even the silly ones. For each, see how few answers they have. If there’s only one, look one move further.'),
    line('6k1/5ppp/8/8/8/8/r4PPP/1Q1R2K1 w - - 0 1', 'It’s your move with a queen and rook. How quickly can you mate?', 'Rd8#', { hint: 'Count who guards d8.', why: 'It was mate in one all along. Always look for the short one first.' }),
    drill('mateIn2', 6, 500, 1000) ] },
  { id: 'l5', name: 'Smothered and corner mates', steps: [
    find('6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', 'Black’s own pieces trap the king. One knight is enough.', 'Nf7#', { hint: 'Only a knight can jump in.', why: 'Smothered mate. The king has no free square.' }),
    find('7k/R7/5N2/8/8/8/8/6K1 w - - 0 1', 'Rook and knight in the corner. This one comes up in endings.', 'Rh7#', { hint: 'The knight guards two squares near the king.', why: 'The knight guards the rook and g8. It’s called the Arabian mate.' }),
    drill('mate', 6, 700, 1100) ] },
] },
{ id: 'u6', name: 'Turn a lead into a win', goal: 'Win the games you’re already winning', why: 'In your last 120 rapid games, 20 of your 50 losses were winning for you at some point. Once you’re ahead, the job changes: fewer pieces, fewer risks.', test: ['convert'], lessons: [
  { id: 'l1', name: 'Trade pieces, not pawns', steps: [
    say('3r2k1/pp3pp1/7p/8/8/7P/PP3PP1/1N1R2K1 w - - 0 1', 'When you’re a piece up, every **piece** trade makes your extra one count more. Keep your **pawns**, because one of them has to become a queen.'),
    find('3r2k1/pp3pp1/7p/8/8/7P/PP3PP1/1N1R2K1 w - - 0 1', 'You have an extra knight. Make the most useful trade.', 'Rxd8+', { hint: 'What’s the last thing that could cause you trouble?', why: 'With the rooks gone, Black has nothing left to attack with.' }),
    quiz('r2q1rk1/pp3ppp/2n5/8/8/2N2N2/PP3PPP/R2Q1RK1 w - - 0 1', 'You’re a knight up. Qxd8 or a sharp attack with Ng5?', ['Ng5, finish them off', 'Swap queens'], 1, 'Boring wins count the same. Without queens they can’t trick you into mate.', { a: [['d1', 'd8', 'good']] }),
    play('3r2k1/pp3pp1/7p/8/8/2N4P/PP3PP1/3R2K1 w - - 0 1', 'win', 'Win this against a player of about your level. Trade rooks, then bring your king.', { elo: 800 }) ] },
  { id: 'l2', name: 'King and rook mate', steps: [
    say('8/8/8/4k3/8/8/8/R3K3 w - - 0 1', 'You’ll need this one for real.\n\n1. Rook **fences** the king in\n2. Your king walks up until the two kings **face each other**\n3. Then **check** from the side and the king must go back\n4. If you’re not facing, make a waiting move with the rook'),
    find('4k3/8/4K3/8/8/8/8/7R w - - 0 1', 'The kings are facing. Check from the side.', 'Rh8#', { hint: 'All the way up.', why: 'Your king takes away all three squares in front.' }),
    find('4k3/7R/3K4/8/8/8/8/8 b - - 0 1', 'As Black here, which way do you run to make it harder?', 'Kf8 Kd8', { side: 'b', best: 'Kf8', hint: 'Away from the white king, towards the rook.', why: 'Kf8 attacks nothing yet but heads for the rook. When you’re attacking, move the rook to the far side when this happens.' }),
    play('8/8/8/4k3/8/8/8/R3K3 w - - 0 1', 'mate', 'Mate with king and rook. You have 50 moves, and 16 is perfect.') ] },
  { id: 'l3', name: 'Keep it simple when you’re winning', steps: [
    quiz('6k1/pp3ppp/8/8/8/8/PP3PPP/3Q2K1 w - - 0 1', 'You’re a whole queen up. What’s the first thing to check every move?', ['How to win faster', 'Whether they threaten mate or can trap my queen', 'How to win their pawns'], 1, 'You can only lose this by being careless. Safety first, then pick off pawns.'),
    find('6k1/pp3ppp/8/8/8/8/PP3PPP/3Q2K1 w - - 0 1', 'Is there something even better?', 'Qd8#', { hint: 'Look at every check.', why: 'Careful and quick at once. Always look at the checks.' }),
    play('6k1/pp3pp1/7p/8/8/8/PP3PPP/3Q2K1 w - - 0 1', 'win', 'Now they have an escape square. Win it cleanly.', { elo: 900 }) ] },
  { id: 'l4', name: 'Real leads from real games', steps: [
    say('r2q1rk1/pp3ppp/2n5/8/8/2N2N2/PP3PPP/R2Q1RK1 w - - 0 1', 'These come from real games where one side had just won material. Your rules:\n\n1. Check their threats first\n2. Trade pieces when it’s safe\n3. Use your king once the queens are off'),
    { t: 'convert', n: 1 } ] },
] },
{ id: 'u4', name: 'Tactics that win pieces', goal: 'See two-move tricks, both ways', why: 'You find pins well, at 54% against 40%. Forks are your one tactic below your peers, and you let opponents pin you too often.', test: ['fork', 'pin', 'skewer', 'discoveredAttack'], lessons: [
  { id: 'l1', name: 'Knight forks', steps: [
    find('r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1', 'One jump hits the king and a rook.', 'Nxc7+', { hint: 'c7 is a classic fork square.', why: 'The king has to move, then you take the rook on a8.' }),
    say('r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1', 'A knight always lands on the opposite colour. So it can only fork pieces standing on the **same colour** as each other.\n\nKing and rook on e8 and a8 are both light. The fork square is dark: c7.', { m: { e8: 'key', a8: 'key', c7: 'good' } }),
    tap('4k3/8/8/1q6/8/2N5/8/4K3 w - - 0 1', 'Quick check: tap the black piece your knight already attacks.', 'b5', 'From c3 it covers b5, d5, a4, e4, a2, b1, d1 and e2.'),
    drill('knightFork', 6, 500, 1000) ] },
  { id: 'l2', name: 'Pawn and queen forks', steps: [
    find('r1bqk2r/pppp1ppp/5n2/2b1n3/4P3/2N5/PPPP1PPP/R1BQKB1R w KQkq - 0 6', 'This comes from your Vienna. You gave a knight on e5. Get it back.', 'd4', { hint: 'A pawn can attack two pieces at once.', why: 'The pawn hits both the bishop and the knight. One must fall.' }),
    find('4k3/ppp2ppp/8/8/4n3/8/PP3PPP/3QK3 w - - 0 1', 'The knight on e4 is loose. Find a queen check that also hits it.', 'Qa4+', { hint: 'Look along the fourth rank.', why: 'Loose piece plus open king equals queen fork.' }),
    drill('fork', 7, 500, 1000) ] },
  { id: 'l3', name: 'Pins: pile on', steps: [
    find('4k3/ppp3pp/5p2/4n3/8/8/PPP2PPP/4RK2 w - - 0 1', 'The knight can’t legally move, because the king is behind it. Attack it with something cheap.', 'f4', { hint: 'A pawn.', why: 'A pinned piece is a sitting target. Hit it again, ideally with a pawn.' }),
    quiz('r1bqkb1r/ppp2ppp/2np1n2/1B2p3/3PP3/2N2N2/PPP2PPP/R1BQK2R b KQkq - 0 5', 'Which black piece is pinned?', ['Knight on f6', 'Knight on c6', 'Pawn on d6'], 1, 'The bishop on b5 looks straight through c6 to the king. That knight can’t take on d4 or guard e5 properly.', { a: [['b5', 'e8', 'key']] }),
    drill('pin', 6, 600, 1100) ] },
  { id: 'l4', name: 'Getting out of pins', steps: [
    say('rnbqkb1r/ppp2ppp/4pn2/3p2B1/2PP4/2N5/PP2PPPP/R2QKBNR b KQkq - 3 4', 'You allow pins 4.7 times per 1,000 moves against 3.4 for peers. You can’t avoid every pin, but you can answer them early:\n\n1. **Put something in between** (...Be7)\n2. **Kick the pinner** (...h6)\n3. **Step off the line** with the king or queen', { side: 'b', a: [['g5', 'd8', 'bad']] }),
    find('rnbqkb1r/ppp2ppp/4pn2/3p2B1/2PP4/2N5/PP2PPPP/R2QKBNR b KQkq - 3 4', 'Take the sting out of the pin while developing.', 'Be7 Nbd7 h6 c6', { side: 'b', best: 'Be7', hint: 'Slide a bishop in between.', why: 'With the bishop on e7 the knight can move freely again.' }),
    find('4r1k1/ppp2ppp/8/8/8/4B3/PPP2PPP/R3K2R w KQ - 0 1', 'Your bishop on e3 is pinned to your king. Get off the line.', 'O-O O-O-O Kd2 Kf1 Kd1', { best: 'O-O-O', hint: 'You haven’t castled yet.', why: 'Castling solves the pin and brings a rook out. Don’t leave your king on a file with an enemy rook.' }),
    tap('r2qk2r/ppp2ppp/2np1n2/2b1p1B1/2B1P1b1/2NP1N2/PPP2PPP/R2QK2R w KQkq - 0 7', 'Each side has one pinned knight. Tap both.', 'f3 f6', 'Both are stuck in front of their queen. If f3 moves, you lose the queen on d1. Knowing which of your pieces can’t move is half of avoiding trouble.'),
    safe(6) ] },
  { id: 'l5', name: 'Skewers', steps: [
    find('4k2r/8/8/8/8/8/8/R3K3 w - - 0 1', 'A skewer is a pin the other way round. The big piece is in front and has to move.', 'Ra8+', { hint: 'Check along the back rank.', why: 'The king steps aside and you take the rook on h8.' }),
    find('r5k1/5ppp/8/3q4/8/6P1/5P1P/4RBK1 w - - 0 1', 'The black queen and rook stand on one long diagonal. Use it.', 'Bg2', { hint: 'Which piece moves on diagonals?', why: 'The queen has to deal with the bishop, and the rook on a8 is behind her. You win at least rook for bishop.' }),
    drill('skewer', 6, 500, 1000) ] },
  { id: 'l6', name: 'Discovered attacks', steps: [
    line('3q2k1/ppp2ppp/8/8/8/3B4/PPP2PPP/3R2K1 w - - 0 1', 'Your bishop blocks your own rook. Move it with check and see what opens up.', 'Bxh7+ Kxh7 Rxd8', { hint: 'Which bishop move forces the king to react?', why: 'The check uses up their move. Then the rook takes the queen.' }),
    say('3q2k1/ppp2ppp/8/8/8/3B4/PPP2PPP/3R2K1 w - - 0 1', 'Look for your own pieces standing **in front of** your rooks, bishops and queen. If the front one can move with a threat, you have two threats in one move.', { a: [['d1', 'd8', 'good'], ['d3', 'h7', 'key']] }),
    drill('discoveredAttack', 6, 600, 1100) ] },
  { id: 'l7', name: 'Remove the guard', steps: [
    line('r5k1/ppp2ppp/2n5/1B6/3b4/5N2/PPP2PPP/R5K1 w - - 0 1', 'The bishop on d4 has one guard. Deal with the guard.', 'Bxc6 bxc6 Nxd4', { hint: 'What protects d4?', why: 'Trade the guard, then take what it guarded.' }),
    drill('guard', 5, 700, 1200), drill('fork', 3, 700, 1100) ] },
] },
{ id: 'u8', name: 'Defend like a nuisance', goal: 'Make them earn every point', why: 'Your attacking accuracy beats your peers, but defending is 49% against 52%. Players near 500 often fail to finish you off if you stay calm.', test: ['defend', 'safe'], lessons: [
  { id: 'l1', name: 'Answer with a gain', steps: [
    say('r1bqk2r/pppp1ppp/2n2n2/4p1N1/1bB1P3/2N5/PPPP1PPP/R1BQK2R b KQkq - 0 5', 'When something is attacked, don’t just retreat. Try in this order:\n\n1. Can I **take** the attacker?\n2. Can I **counter** with a bigger threat?\n3. Can I **guard** it while developing?\n4. Only then, **retreat**.', { side: 'b' }),
    find('r1bqk2r/pppp1ppp/2n2n2/4p1N1/1bB1P3/2N5/PPPP1PPP/R1BQK2R b KQkq - 0 5', 'You’re Black. Two pieces hit f7. Guard it and finish your development in one move.', 'O-O', { side: 'b', hint: 'Which move brings a rook to f8?', why: 'f7 now has two guards. If White takes twice, you get bishop and knight for rook and pawn, which is good for you.' }),
    drill('defend', 6, 600, 1200) ] },
  { id: 'l2', name: 'Trade the attackers', steps: [
    say('r4rk1/ppp2ppp/3b4/3q4/8/2PQ4/PP3PPP/R1B2RK1 w - - 0 1', 'An attack needs pieces. Swap off the most dangerous one and it usually dies. Offer trades of **queens** first.', { a: [['d3', 'd5', 'good']] }),
    find('r4rk1/ppp2ppp/3b4/3q4/8/2PQ4/PP3PPP/R1B2RK1 w - - 0 1', 'Your d3 queen is hit, and theirs has no guard. What do you do?', 'Qxd5', { hint: 'Look at the simplest capture.', why: 'It wasn’t a trade at all. Their queen was loose.' }),
    find('r2r2k1/ppp2ppp/8/3q4/3P4/2P2Q1P/PP3PP1/R2R2K1 w - - 0 1', 'Black’s queen is annoying. Make the trade.', 'Qxd5', { hint: 'Queens are facing each other.', why: 'After ...Rxd5 there’s no attack left and nothing to worry about.' }),
    safe(5) ] },
  { id: 'l3', name: 'Attack on the wing? Hit the centre', steps: [
    quiz('r1bq1rk1/ppp2pp1/2np1n1p/2b1p3/2B1P1P1/2NP1N1P/PPP2P2/R1BQK2R b KQ - 0 8', 'White throws pawns at you with g4 while their king sits in the middle. Best reaction?', ['Push your own king-side pawns', 'Break open the centre', 'Move your king to h8 and wait'], 1, 'Their king is the one stuck in the middle. Open lines there, for example with ...Be6 and ...d5.', { side: 'b' }),
    quiz('r1bq1rk1/ppp2pp1/2np1n1p/2b1p3/2B1P1P1/2NP1N1P/PPP2P2/R1BQK2R b KQ - 0 8', 'Before you do, what must you check?', ['Whether g5 is a real threat', 'Whether you can win the h3 pawn', 'Nothing, speed is everything'], 0, 'After g5 and a swap on g5, the g-file opens near your king. Know your answer before you start your own play.', { side: 'b', a: [['g4', 'g5', 'bad']] }),
    drill('defend', 5, 700, 1250) ] },
  { id: 'l4', name: 'Losing isn’t lost', steps: [
    say('6k1/5ppp/8/8/8/2q5/5PPP/3R2K1 w - - 0 1', 'From worse positions you still win 23% of endgames, better than your peers. Don’t resign. Instead:\n\n1. **Keep pieces on**\n2. Set **one problem** every move\n3. Aim for their king, or for stalemate\n4. Never play a trap that makes your position worse if they see it'),
    find('6k1/5ppp/8/8/8/2q5/5PPP/3R2K1 w - - 0 1', 'You’re a queen for a rook down. Did they leave the door open?', 'Rd8#', { hint: 'Their king has no air.', why: 'One careless move and the game flips. They forgot the escape square, and you didn’t.' }),
    drill('backRankMate', 3, 700, 1200), drill('mateIn2', 3, 700, 1100) ] },
] },
{ id: 'u7', name: 'Pawns and plans', goal: 'Know what to do when nothing is happening', why: 'Strategy is your lowest area at 485. Pawn structure accuracy is 47% against 52% for peers. This unit is where the rest of the climb comes from.', test: ['strategy'], lessons: [
  { id: 'l1', name: 'Pawns don’t go backwards', steps: [
    say('r2q1rk1/ppp2ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPP2PPP/R2Q1RK1 w - - 4 8', 'Before you push a pawn, look at the two squares it guards now. After the push, **it never guards them again.**\n\nIf you can’t say what the push does for you, move a piece instead.', { a: [['h2', 'g3', 'key'], ['g2', 'f3', 'key'], ['g2', 'h3', 'key']] }),
    quiz('r2q1rk1/ppp2ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPP2PPP/R2Q1RK1 w - - 4 8', 'If you play g4, which squares can no pawn of yours easily guard any more?', ['f3 and h3', 'c3 and e3', 'g5 and h5'], 0, 'Those are right beside your king. Enemy pieces love them.', { m: { f3: 'bad', h3: 'bad' } }),
    quiz('r1bqkbnr/1ppp1ppp/p1B5/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 4', 'White took on c6. Your rule of thumb for taking back with a pawn?', ['Towards the centre, usually', 'Away from the centre, always'], 0, 'Usually towards the centre, to keep more central pawns. This position is one of the exceptions: ...dxc6 opens your queen and bishop, and Nxe5 is met by ...Qd4. A rule is where you start, not where you stop.', { side: 'b' }),
    quiz('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'A pawn move is usually good when it does one of these. Which one doesn’t belong?', ['Fights for the centre', 'Opens a line for a piece', 'Gives you something to do'], 2, 'If you’re out of ideas, improve a piece. A spare pawn move is how weaknesses start.') ] },
  { id: 'l2', name: 'Spot the weak pawn', steps: [
    tap('r4rk1/pp3ppp/2n5/3p4/8/5N2/PP2PPPP/R4RK1 w - - 0 1', '**Isolated** means no friendly pawn on the files next to it. Tap Black’s isolated pawn.', 'd5', 'No pawn can ever guard d5, so pieces have to.'),
    tap('r4rk1/pp3ppp/2n5/8/8/2P2N2/P1P2PPP/R4RK1 b - - 0 1', '**Doubled** means two on one file. Tap both of White’s doubled pawns.', 'c2 c3', 'They can’t guard each other, and they’re slow to become a queen.', { side: 'b' }),
    tap('r4rk1/pp3p1p/3p1p2/8/4P3/2N5/PPP2PPP/R4RK1 w - - 0 1', 'Tap Black’s **four weak pawns**: the ones that are doubled, or have no friendly pawn on the files beside them.', 'd6 f6 f7 h7', 'The d-pawn is isolated, the f-pawns are doubled with nothing beside them, and the h-pawn is alone. That’s what a bad structure looks like.'),
    quiz('r4rk1/pp3ppp/2n5/3p4/8/5N2/PP2PPPP/R4RK1 w - - 0 1', 'How do you play against an isolated pawn?', ['Block the square in front, then attack it', 'Trade your pawn for it at once', 'Ignore it'], 0, 'Put a knight on d4. The pawn can’t move, so it can’t run away. Then aim your rooks at it.', { a: [['f3', 'd4', 'good']] }) ] },
  { id: 'l3', name: 'Attack the weakness', steps: [
    find('r2r2k1/pp3ppp/2n5/3p4/8/2P2N2/PP3PPP/R2R2K1 w - - 0 1', 'Block the isolated pawn with your best blocker.', 'Nd4 Kf1 Rd2 Rd3', { best: 'Nd4', hint: 'A knight sits well in front of a pawn.', why: 'Knights are ideal blockers, because they still attack while standing still.' }),
    find('2r3k1/pp3ppp/8/3p4/8/8/PP3PPP/2R3K1 w - - 0 1', 'First things first. The rooks face each other. What’s simplest?', 'Rxc8#', { hint: 'Is that rook guarded?', why: 'It wasn’t guarded and it’s mate. Checks and captures come before plans, every time.' }),
    find('1b1r2k1/pp3pp1/2n4p/3p4/8/2N2N2/PP3PPP/3R2K1 w - - 0 1', 'Two of your pieces hit d5. Count, then act.', 'Nxd5', { hint: 'Attackers: knight and rook. Guards: rook.', why: 'Two against one. You win a clean pawn.' }),
    drill('hangingPiece', 3, 700, 1200) ] },
  { id: 'l4', name: 'Improve your worst piece', steps: [
    say('r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 9', 'When there’s no tactic, this is the best question in chess: **which of my pieces is doing the least?** Then make it better.', { m: { c1: 'bad', a1: 'bad' } }),
    quiz('r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 9', 'White to move. Which piece needs help the most?', ['Knight on f3', 'Bishop on c1', 'Bishop on d3'], 1, 'The e3 pawn shuts it in. b3 and Bb2, or a3 and b4, gives it a job.'),
    quiz('r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 b - - 0 9', 'And for Black?', ['Bishop on c8', 'Knight on c6', 'Rook on f8'], 0, 'It’s stuck behind e6. ...b6 and ...Bb7 is the usual fix.', { side: 'b' }),
    quiz('r2q1rk1/ppp2ppp/2npbn2/4p3/4P3/P1NPBN2/1PP2PPP/R2Q1RK1 w - - 0 10', 'Nothing is hanging and nothing is threatened. What’s a sensible plan?', ['Push h4 and g4', 'Qd2, then bring a rook to the centre', 'Move the f3 knight back and forth'], 1, 'Connect the rooks and put them where files may open. You’re ready for whatever happens.') ] },
  { id: 'l5', name: 'Rooks need open files', steps: [
    tap('r4rk1/pp2bppp/2p2n2/8/8/2P2N2/PP2BPPP/R4RK1 w - - 0 1', 'An open file has no pawns on it. Tap any square on **one** of the open files (d or e).', 'd1 d2 d3 d4 d5 d6 d7 d8 e1 e3 e4 e5 e6 e8', 'Both the d-file and the e-file are open. That’s where your rooks belong.', { any: 1 }),
    find('r4rk1/pp3ppp/2p2n2/8/8/2P2N2/PP3PPP/R4RK1 w - - 0 1', 'Take an open file.', 'Rfe1 Rad1 Rfd1 Rae1', { best: 'Rfe1', hint: 'Slide a rook to d1 or e1.', why: 'The first rook on an open file usually keeps it.' }),
    find('6k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1', 'Rooks also love the seventh rank. But check the last rank first.', 'Rd8#', { hint: 'Black has no escape square.', why: 'If there were an escape square, Rd7 would tie Black down by hitting b7.' }),
    find('6k1/pp3pp1/7p/8/8/7P/PP3PP1/3R2K1 w - - 0 1', 'Now they have an escape square. Go to the seventh.', 'Rd7 Rd8+', { best: 'Rd7', hint: 'Attack a row of pawns from the side.', why: 'The b7 pawn drops and the king is stuck.' }) ] },
  { id: 'l6', name: 'Outposts: squares they can’t defend', steps: [
    say('r4rk1/pp3ppp/3p4/4p3/4P3/2N5/PPP2PPP/R4RK1 w - - 0 1', 'Black’s pawns on d6 and e5 have both gone past d5, and there’s no c-pawn. So **no black pawn can ever attack d5.** A knight there can’t be kicked out.', { m: { d5: 'good' } }),
    find('r4rk1/pp3ppp/3p4/4p3/4P3/2N5/PPP2PPP/R4RK1 w - - 0 1', 'Use it.', 'Nd5 Rfd1 Rad1 Nb5', { best: 'Nd5', hint: 'Jump in.', why: 'It hits c7, e7 and f6, and it’s there to stay.' }),
    tap('r4rk1/pp4pp/3p1p2/8/2P1p3/4N3/PP3PPP/R4RK1 w - - 0 1', 'Tap the square where your knight could sit safely in front of the d6 pawn.', 'd5', 'Your c4 pawn guards it, and no black pawn can attack it.'),
    quiz('r4rk1/pp3ppp/3p4/4p3/4P3/2N5/PPP2PPP/R4RK1 b - - 0 1', 'How do you stop your opponent getting outposts?', ['Keep pawns able to cover the key squares', 'Push pawns as far as possible', 'Trade all your pawns'], 0, 'Every time you push past a square, you give it away. That’s why we ask before each push.', { side: 'b' }) ] },
  { id: 'l7', name: 'Space and pawn breaks', steps: [
    say('rnbqkb1r/pp3ppp/4pn2/2pp4/3P1B2/4PN2/PPP2PPP/RN1QKB1R w KQkq - 0 5', 'A **break** is a pawn move that hits their pawns and opens lines. If you’re squeezed, a break frees you.\n\nBlack’s break against d4 is ...c5. In the Italian it’s ...d5. In your Vienna it’s f4.', { a: [['c5', 'd4', 'good']] }),
    find('rnbqkb1r/ppp2ppp/4pn2/3p4/3P1B2/4PN2/PPP2PPP/RN1QKB1R b KQkq - 0 4', 'You’re Black. Play the freeing break.', 'c5 Bd6 Be7', { side: 'b', best: 'c5', hint: 'Hit d4 with a pawn.', why: 'It challenges the centre, opens the c-file and gives the knight c6.' }),
    quiz('r1bqkb1r/pp1n1ppp/2n1p3/2ppP3/3P4/2P2N2/PP3PPP/RNBQKB1R w KQkq - 0 6', 'White has more space here. Should White want lots of trades?', ['Yes, trades help the side with space', 'No, trades help the cramped side'], 1, 'The cramped side has too many pieces and too few squares. Keep pieces on when you have more room.'),
    quiz('r2q1rk1/ppp2ppp/2npbn2/2b1p3/2B1P3/2PPBN2/PP3PPP/RN1Q1RK1 w - - 4 8', 'What is White’s natural break here?', ['d4', 'h4', 'a3'], 0, 'It hits e5 and the c5 bishop. Prepare it with your pieces first, so you keep the centre when they take.', { a: [['d3', 'd4', 'good']] }) ] },
] },
{ id: 'u9', name: 'Endings worth points', goal: 'Win level endings', why: 'Endgames are your best area at 564. A few exact ideas will stretch that lead.', test: ['endgame'], lessons: [
  { id: 'l1', name: 'Wake the king up', steps: [
    say('8/pp3k1p/6p1/8/8/6P1/PP3K1P/8 w - - 0 1', 'Once the queens are off, your king is a strong piece. March it to the **centre** straight away. In level endings the more active king usually wins.'),
    find('8/pp3k1p/6p1/8/8/6P1/PP3K1P/8 w - - 0 1', 'Start marching.', 'Ke3 Kf3 Ke2', { best: 'Ke3', hint: 'Towards d4 and e4.', why: 'From d4 or e5 it can attack pawns on both sides.' }),
    play('8/pp3k1p/6p1/8/3P4/6P1/PP3K1P/8 w - - 0 1', 'win', 'You have one extra pawn. Bring the king up, push the passed pawn with help, and win.', { elo: 1000 }) ] },
  { id: 'l2', name: 'Can the king catch the pawn?', steps: [
    say('8/8/8/P5k1/8/8/8/6K1 w - - 0 1', 'Draw a square from the pawn to the last rank. If their king can step **inside the square**, it catches the pawn. If not, just run.\n\nHere the square is a5 to d8. Black’s king is on g5.', { m: { a5: 'key', d5: 'key', a8: 'key', d8: 'key' } }),
    quiz('8/8/8/P5k1/8/8/8/6K1 w - - 0 1', 'White to move. Does the pawn get through?', ['Yes, just push', 'No, it gets caught'], 0, 'After a6 the king is still well outside the square.'),
    quiz('8/8/8/P7/4k3/8/8/6K1 b - - 0 1', 'Black to move. Can the king catch it?', ['Yes', 'No'], 0, '...Kd5 steps into the square, and the king reaches a8 or b7 in time.', { side: 'b', a: [['e4', 'd5', 'good']] }),
    find('8/8/8/P5k1/8/8/8/6K1 w - - 0 1', 'Win it.', 'a6', { hint: 'No need for your king.', why: 'Three more moves and it’s a queen.' }) ] },
  { id: 'l3', name: 'The opposition', steps: [
    say('4k3/8/4K3/4P3/8/8/8/8 b - - 0 1', 'Kings facing each other with one square between is called the **opposition**. The side that **doesn’t** have to move is in charge.\n\nYour king goes **in front** of the pawn, not behind it.', { m: { e6: 'good', e8: 'key' } }),
    find('4k3/8/8/3K4/4P3/8/8/8 w - - 0 1', 'Get your king in front of the pawn.', 'Ke6 Kd6', { best: 'Ke6', hint: 'Face the black king.', why: 'Your king leads and the pawn follows. Slower moves such as Ke5 only draw.' }),
    find('8/4k3/8/4K3/4P3/8/8/8 b - - 0 1', 'You’re Black, and White has the opposition. Which moves keep you closest?', 'Kd7 Kf7 Ke8 Kd8 Kf8', { side: 'b', best: 'Ke8', hint: 'You must give way. Every move loses against good play.', why: 'Having to move is the problem. Remember it from White’s side: make them move.' }),
    play('4k3/8/8/3K4/4P3/8/8/8 w - - 0 1', 'promote', 'Now win it. King first, pawn second.', { sf: 1 }) ] },
  { id: 'l4', name: 'Rooks behind passed pawns', steps: [
    say('6k1/5pp1/8/P7/8/6P1/5PK1/R7 w - - 0 1', 'Put your rook **behind** a passed pawn. As the pawn moves up, the rook gets more room. That goes for their passed pawns too: get behind them.', { a: [['a1', 'a8', 'good']] }),
    find('6k1/5pp1/7p/P7/8/6P1/r4PK1/3R4 w - - 0 1', 'Black’s rook is behind your pawn. Is there anything forcing first?', 'Rd5 Rd8+ Rb1 Rd6', { best: 'Rd5', hint: 'Guard the pawn, or check and see.', why: 'Guarding from the side is second best, but it keeps the pawn alive while your king comes.' }),
    quiz('6k1/5pp1/7p/P7/8/6P1/r4PK1/3R4 w - - 0 1', 'In rook endings, what matters most after king safety?', ['Counting pawns', 'An active rook', 'Trading the rooks at any price'], 1, 'An active rook is often worth a pawn. Don’t leave yours tied down.'),
    drill('endgame', 5, 600, 1100) ] },
] },
{ id: 'u10', name: 'Play like a 1000', goal: 'Bring it all to real games', why: 'By now the knowledge is there. This is about using it when the clock is running.', test: ['mixed'], lessons: [
  { id: 'l1', name: 'The ten-second routine', steps: [
    say('r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NPBN2/PPP2PPP/R2Q1RK1 b - - 5 7', '**When they move:** what changed? Checks, captures, threats.\n\n**When you’ve chosen a move:** picture it on the board. What’s their most annoying reply?\n\n**Then** play it. Ten seconds, every move, even the obvious ones.'),
    quiz('r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NPBN2/PPP2PPP/R2Q1RK1 b - - 5 7', 'When is it OK to skip the check?', ['When recapturing', 'In the opening', 'Never, though recaptures can be quicker'], 2, 'Most blunders feel obvious and safe at the time. That’s why they happen.', { side: 'b' }),
    safe(10) ] },
  { id: 'l3', name: 'Finish every game', steps: [
    say(START, 'Leaving a game counts as a loss, even if the position was fine. Those are the cheapest points you’ll ever save.\n\nYour rules:\n\n1. If it’s hopeless, **resign**. If it isn’t, **stay**\n2. Only start a game when you have 20 clear minutes\n3. Review a loss **before** the next game'),
    quiz(START, 'You’re a rook down on move 14 with 7 minutes left. What gives you the best return?', ['Close the app', 'Stay, keep pieces on, and set problems', 'Play instantly and hope'], 1, 'You win 23% of endgames from worse positions, better than your peers at 19%. Those points are only there if you’re still at the board.'),
    quiz(START, 'Your results after a loss are about the same as usual. When is it still right to stop?', ['When I’m tired or rushing', 'After every loss', 'Never'], 0, 'Tilt doesn’t show up in your games, so you don’t need a strict limit. Stop when you notice you’re moving without checking.') ] },
  { id: 'l4', name: 'Review a game in five minutes', steps: [
    say(START, '1. Find the **first** moment the game turned\n2. Say in one sentence what you missed\n3. Give it a name: hung piece, missed threat, fork, no plan\n4. Put it in your review deck\n\nThe My games screen does steps 1, 3 and 4 for you. **Step 2 is yours**, and it’s the one that teaches.'),
    quiz(START, 'You lost a piece on move 12 and got mated on move 30. Which do you study?', ['Move 30', 'Move 12', 'Every move'], 1, 'The game was decided on move 12. Fix the first mistake and move 30 never comes.'),
    say(START, 'With Diamond, run **Game Review** on chess.com after each real game too. Use this app for the drills it can’t give you: your own mistakes, repeated until they stop.') ] },
  { id: 'l5', name: 'Final exam', steps: [
    say(START, 'Twelve mixed puzzles with no hints about the theme. Then beat **Magda**.\n\nIf you can do both, you’re playing at the level you set out to reach.'),
    drill('mixed', 12, 800, 1200) ] },
] },
];
