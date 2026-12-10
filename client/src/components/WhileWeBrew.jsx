import { useState, useEffect, useRef } from 'react';
import { Coffee, Music, HelpCircle, MessageCircleHeart, RefreshCw, Trophy } from 'lucide-react';
import { api } from '../api.js';

const TRIVIA = [
  {
    q: 'Which Karnataka hill range is celebrated as the birthplace of Indian coffee?',
    options: ['Bababudangiri', 'Nandi Hills', 'Coorg Valley', 'Nilgiris'],
    answer: 0,
    fact: 'In the 1670s, Baba Budan brought seven raw coffee beans from Mocha and planted them in Chikmagalur’s Bababudangiri hills.',
  },
  {
    q: 'What gives South Indian Filter Coffee its signature velvety thickness and aroma?',
    options: ['Roasted chicory blend', 'Cornstarch', 'Condensed milk', 'Nutmeg'],
    answer: 0,
    fact: 'Traditional 80:20 coffee-to-chicory powder slows the drip and gives a rich, caramelised body when frothed in a brass dabara.',
  },
  {
    q: 'Which prized Kashmiri spice gives Kashmiri Kahwa its golden glow?',
    options: ['Turmeric', 'Saffron (Kesar)', 'Star Anise', 'Cinnamon'],
    answer: 1,
    fact: 'Pampore saffron strands steeped with green tea, cardamom, and crushed almonds create authentic Kahwa.',
  },
  {
    q: 'Bun Maska paired with Irani Chai became iconic in which Indian city’s Irani cafes?',
    options: ['Jaipur', 'Mumbai & Pune', 'Kolkata', 'Kochi'],
    answer: 1,
    fact: 'Early 20th-century Irani cafes in Mumbai and Pune made sweet maska-laden buns and cutting chai a beloved daily ritual.',
  },
  {
    q: 'What does "Kadak" mean when you order a Kulhad Chai?',
    options: ['Iced & sweet', 'Strong & briskly simmered', 'Decaf', 'Served with lemon'],
    answer: 1,
    fact: 'Kadak chai is simmered longer with crushed ginger and tea leaves for a bold, punchy cup.',
  },
];

const TABLE_CARDS = [
  'If you could only order one Indian street snack for the rest of the year, what wins?',
  'Quick debate: Kulhad Masala Chai at dawn or Iced Cold Coffee at midnight?',
  'Share one unexpectedly great thing that happened to you this week.',
  'If your table opened a boutique cafe together, what would its signature dish be?',
  'Two truths and one food confession — everyone at the table guesses the lie!',
  'What song instantly makes a rainy evening in a cafe feel cinematic?',
  'Best childhood memory involving chai, biscuits, or monsoon snacks?',
];

export function WhileWeBrew() {
  const [tab, setTab] = useState('pour'); // 'pour' | 'vibe' | 'trivia' | 'cards'

  // 1. Dabara Pour Challenge state
  const [fill, setFill] = useState(0);
  const [pouring, setPouring] = useState(false);
  const [pourMsg, setPourMsg] = useState('Hold the button and release inside the golden zone (76%–90%)!');
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const rafRef = useRef(null);
  const fillRef = useRef(0);

  useEffect(() => {
    if (!pouring) return;
    let last = performance.now();
    const tick = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      const next = Math.min(100, fillRef.current + dt * 58);
      fillRef.current = next;
      setFill(next);
      if (next >= 100) {
        setPouring(false);
        setStreak(0);
        setPourMsg('Overflowed! Try releasing a little earlier.');
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [pouring]);

  function startPour() {
    fillRef.current = 0;
    setFill(0);
    setPourMsg('Pouring... release in the golden sweet spot!');
    setPouring(true);
  }

  function stopPour() {
    if (!pouring) return;
    setPouring(false);
    const val = Math.round(fillRef.current);
    if (val >= 76 && val <= 90) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setPourMsg(`Master Barista Froth (${val}%)! Perfect dabara pour.`);
    } else if (val < 76) {
      setStreak(0);
      setPourMsg(`A bit light (${val}%) — aim higher for 76%–90%!`);
    } else {
      setStreak(0);
      setPourMsg(`Too full (${val}%) — spilled over the rim!`);
    }
  }

  // 2. Live Cafe Vibe Vote state
  const [vibes, setVibes] = useState({
    'Indie Acoustic': 5,
    'Monsoon Jazz': 4,
    'Sufi Lo-Fi': 6,
    '90s Classics': 3,
  });
  const [votedMood, setVotedMood] = useState('');

  useEffect(() => {
    api.getVibes().then((r) => r.vibes && setVibes(r.vibes)).catch(() => {});
    const es = new EventSource('/api/events');
    es.addEventListener('vibe_updated', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.vibes) setVibes(data.vibes);
      } catch {
        // ignore
      }
    });
    return () => es.close();
  }, []);

  async function handleVoteVibe(mood) {
    setVotedMood(mood);
    try {
      const res = await api.voteVibe(mood);
      if (res.vibes) setVibes(res.vibes);
    } catch {
      // ignore
    }
  }

  const totalVotes = Math.max(
    Object.values(vibes).reduce((s, v) => s + v, 0),
    1
  );

  // 3. Brew Trivia state
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);

  const currentQ = TRIVIA[qIdx];

  function pickAnswer(idx) {
    if (picked !== null) return;
    setPicked(idx);
    if (idx === currentQ.answer) {
      setScore((s) => s + 1);
    }
  }

  function nextQuestion() {
    setPicked(null);
    setQIdx((i) => (i + 1) % TRIVIA.length);
  }

  // 4. Table Conversation Cards
  const [cardIdx, setCardIdx] = useState(0);

  return (
    <section
      className="card"
      style={{
        padding: '1.25rem',
        marginTop: '1.25rem',
        background: '#fdfaf4',
        borderColor: '#e2d7c5',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.9rem' }}>
        <div>
          <div className="eyebrow">While We Brew</div>
          <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Table Activities</h3>
        </div>
        <div className="category-tabs">
          <button
            type="button"
            className={`cat-pill ${tab === 'pour' ? 'active' : ''}`}
            onClick={() => setTab('pour')}
          >
            <Coffee size={12} style={{ marginRight: '0.25rem', verticalAlign: '-1px' }} />
            Dabara Pour
          </button>
          <button
            type="button"
            className={`cat-pill ${tab === 'vibe' ? 'active' : ''}`}
            onClick={() => setTab('vibe')}
          >
            <Music size={12} style={{ marginRight: '0.25rem', verticalAlign: '-1px' }} />
            Cafe Vibe
          </button>
          <button
            type="button"
            className={`cat-pill ${tab === 'trivia' ? 'active' : ''}`}
            onClick={() => setTab('trivia')}
          >
            <HelpCircle size={12} style={{ marginRight: '0.25rem', verticalAlign: '-1px' }} />
            Brew Trivia
          </button>
          <button
            type="button"
            className={`cat-pill ${tab === 'cards' ? 'active' : ''}`}
            onClick={() => setTab('cards')}
          >
            <MessageCircleHeart size={12} style={{ marginRight: '0.25rem', verticalAlign: '-1px' }} />
            Table Cards
          </button>
        </div>
      </div>

      {/* Activity 1: Dabara Pour Challenge */}
      {tab === 'pour' && (
        <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: '11px', padding: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.92rem' }}>Filter Coffee Dabara Pour</strong>
            <span className="font-mono" style={{ fontSize: '0.76rem', color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Trophy size={13} /> Streak: {streak} · Best: {bestStreak}
            </span>
          </div>

          <div
            style={{
              position: 'relative',
              height: '28px',
              background: '#efe9df',
              borderRadius: '999px',
              overflow: 'hidden',
              marginBottom: '0.75rem',
              border: '1px solid var(--border)',
            }}
          >
            {/* Sweet spot marker 76%-90% */}
            <div
              style={{
                position: 'absolute',
                left: '76%',
                width: '14%',
                top: 0,
                bottom: 0,
                background: 'rgba(168, 123, 70, 0.28)',
                borderLeft: '2px dashed #8c4a27',
                borderRight: '2px dashed #8c4a27',
                zIndex: 2,
              }}
            />
            <div
              style={{
                width: `${fill}%`,
                height: '100%',
                background:
                  fill >= 76 && fill <= 90
                    ? 'linear-gradient(90deg, #8c4a27, #215e3f)'
                    : 'linear-gradient(90deg, #a87b46, #6e371b)',
                transition: pouring ? 'none' : 'width 0.2s ease',
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>{pourMsg}</div>
            <button
              type="button"
              className="btn btn-accent"
              style={{ userSelect: 'none', touchAction: 'none', minWidth: '150px' }}
              onPointerDown={startPour}
              onPointerUp={stopPour}
              onPointerLeave={stopPour}
            >
              {pouring ? `Release! (${Math.round(fill)}%)` : 'Hold to Pour'}
            </button>
          </div>
        </div>
      )}

      {/* Activity 2: Live Cafe Vibe Vote */}
      {tab === 'vibe' && (
        <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: '11px', padding: '1rem' }}>
          <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginBottom: '0.75rem' }}>
            Vote for the playlist playing inside The Jovix Cafe right now (updates live across all tables):
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {Object.entries(vibes).map(([mood, count]) => {
              const pct = Math.round((count / totalVotes) * 100);
              const isMine = votedMood === mood;
              return (
                <button
                  key={mood}
                  type="button"
                  onClick={() => handleVoteVibe(mood)}
                  style={{
                    textAlign: 'left',
                    border: isMine ? '1.5px solid var(--accent)' : '1px solid var(--border)',
                    background: isMine ? '#faf5ee' : '#fff',
                    borderRadius: '9px',
                    padding: '0.55rem 0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.28rem' }}>
                    <span>
                      {mood} {isMine && '✓'}
                    </span>
                    <span className="font-mono" style={{ color: 'var(--ink-muted)' }}>
                      {count} votes ({pct}%)
                    </span>
                  </div>
                  <div style={{ height: '6px', background: '#efeae2', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: isMine ? 'var(--accent)' : 'var(--brass)' }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Activity 3: Indian Brew Trivia */}
      {tab === 'trivia' && (
        <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: '11px', padding: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--ink-muted)', marginBottom: '0.45rem' }}>
            <span>Question {qIdx + 1} of {TRIVIA.length}</span>
            <span className="font-mono" style={{ fontWeight: 600, color: 'var(--accent)' }}>Score: {score}</span>
          </div>
          <div style={{ fontWeight: 700, fontSize: '0.94rem', marginBottom: '0.7rem' }}>{currentQ.q}</div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.45rem' }}>
            {currentQ.options.map((opt, idx) => {
              const isCorrect = idx === currentQ.answer;
              const isSelected = idx === picked;
              let style;
              if (picked !== null) {
                if (isCorrect) style = { background: 'var(--sage-soft)', borderColor: 'var(--sage)', color: 'var(--sage)' };
                else if (isSelected) style = { background: 'var(--danger-soft)', borderColor: 'var(--danger)', color: 'var(--danger)' };
              }
              return (
                <button
                  key={opt}
                  type="button"
                  className="btn btn-sm"
                  style={{ justifyContent: 'flex-start', padding: '0.5rem 0.7rem', ...style }}
                  onClick={() => pickAnswer(idx)}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', flex: 1 }}>
                {currentQ.fact}
              </div>
              <button type="button" className="btn btn-sm btn-primary" onClick={nextQuestion}>
                Next Question
              </button>
            </div>
          )}
        </div>
      )}

      {/* Activity 4: Table Conversation Cards */}
      {tab === 'cards' && (
        <div
          style={{
            background: '#1a1613',
            color: '#f6f3ec',
            borderRadius: '11px',
            padding: '1.35rem 1.2rem',
            textAlign: 'center',
          }}
        >
          <div className="eyebrow" style={{ color: '#e6c59c' }}>
            Table Icebreaker #{cardIdx + 1}
          </div>
          <p
            className="font-display"
            style={{
              fontSize: '1.15rem',
              lineHeight: 1.45,
              margin: '0.5rem auto 1.1rem',
              maxWidth: '500px',
            }}
          >
            &ldquo;{TABLE_CARDS[cardIdx]}&rdquo;
          </p>
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: '#f6f3ec', color: '#1a1613' }}
            onClick={() => setCardIdx((i) => (i + 1) % TABLE_CARDS.length)}
          >
            <RefreshCw size={13} /> Draw Next Card
          </button>
        </div>
      )}
    </section>
  );
}
