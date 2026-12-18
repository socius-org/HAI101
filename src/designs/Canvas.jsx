import { useEffect, useRef, useState } from 'react';
import './canvas.css';
import About from './About.jsx';
import Watch, { Player, linkify } from './Watch.jsx';
import {
  series, speakers, speakerById, days, industry, industryRoster, industryById, reading, logos,
  img, photo, initials,
} from '../data.js';

const toMin = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

// The four days of the series: the three academic Fridays and Industry Day, each with its sessions in
// time order (untimed ones last).
const INDUSTRY_DAY = { ...industry, id: 'industry', label: industry.title, sessions: industry.sessions || [] };
const byStart = (a, b) => (a.start && b.start ? toMin(a.start) - toMin(b.start) : a.start ? -1 : b.start ? 1 : 0);
const ALL_DAYS = [...days, INDUSTRY_DAY].map((d) => ({ ...d, sessions: [...d.sessions].sort(byStart) }));

// A session's speaker, academic or Industry Day; the line under their name is the company on Industry Day.
const bySpeaker = (id) => (id ? speakerById[id] || industryById[id] : null);
const affil = (sp) => sp?.company || sp?.affiliation || 'Affiliation TBC';
// A speaker's headshot: Industry Day speakers carry their own path, the academic roster's follows the id.
const face = (sp) => (sp.photo ? img(sp.photo) : photo(sp));
// The company entry (industry.companies) behind an Industry Day speaker, for the "About <company>" block in their bio.
const companyOf = (sp) => (sp?.company ? industry.companies?.find((c) => c.name === sp.company) : null);
// A session names one speaker (`speaker`) or several giving a joint talk (`speakers`).
const speakerIds = (s) => s.speakers || (s.speaker ? [s.speaker] : []);
const sessionSpeakers = (s) => speakerIds(s).map(bySpeaker).filter(Boolean);
// A talk given inside an open-floor slot (sessions[].talk), as a session of its own.
const socialTalk = (s) => (s.kind === 'social' && s.talk ? { ...s.talk, start: s.start, end: s.end } : null);
// Breaks: kind 'lunch' or 'coffee', never counted as a talk.
const isBreak = (s) => s.kind === 'lunch' || s.kind === 'coffee';
// "Fernand Gobet and Nick Oh": names joined for a sentence.
const joinNames = (names) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] || '';
const shortName = (id) => bySpeaker(id)?.name.replace(/^(Prof\.|Dr\.) /, '') || id;

// The Recordings section's talks, day by day: every session but the breaks, with who gave it spelled out.
// A talk with a `video` (a YouTube id, see data.js) plays; one without is listed as not recorded.
const WATCH_DAYS = ALL_DAYS.map((d) => ({
  id: d.id,
  label: d.label,
  date: d.date,
  talks: d.sessions
    .filter((s) => !isBreak(s))
    .flatMap((s) => (s.kind === 'social' ? [socialTalk(s)].filter(Boolean) : [s]))
    .map((s) => {
      const sps = sessionSpeakers(s);
      return {
        ...s,
        key: `${d.id}-${speakerIds(s).join('+')}-${s.kind || 'talk'}`,
        dateLong: d.dateLong,
        who: joinNames(sps.map((sp) => sp.name)),
        from: [...new Set(sps.map(affil))].join(' · '),
        speakerList: sps.map((sp) => ({ id: sp.id, short: shortName(sp.id) })),
      };
    }),
}));

// The lab line with its named labs and advisors linked (speakers[].links: phrase -> page).
const linkPhrases = (text, links) => {
  if (!links) return text;
  const keys = Object.keys(links).filter((k) => text.includes(k)).sort((a, b) => text.indexOf(a) - text.indexOf(b));
  const out = [];
  let rest = text;
  keys.forEach((k, i) => {
    const [before, after] = [rest.slice(0, rest.indexOf(k)), rest.slice(rest.indexOf(k) + k.length)];
    out.push(before, <a key={i} href={links[k]} target="_blank" rel="noreferrer">{k}</a>);
    rest = after;
  });
  out.push(rest);
  return out;
};

// "profiles.stanford.edu", "sumervaid.com", "Google Scholar", "LinkedIn": how a speaker's page reads on the link line.
const siteLabel = (url) => {
  const host = url.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  return host === 'scholar.google.com' ? 'Google Scholar' : host === 'linkedin.com' ? 'LinkedIn' : host;
};
const siteLinks = (s) => [].concat(s.url || []);

// The paper plate under a card: one logo, two side by side (a split plate), or the affiliation as text.
// scales (optional, by position) enlarge a logo on a split plate past its half share; see industry.speakers[].logoScale.
// word (optional) is set beside a symbol-only logo as its wordmark; see industry.speakers[].logoWord.
function LogoPlate({ srcs, scales = [], alt, word }) {
  const style = (i) => {
    const k = scales[i];
    return k && k !== 1 && srcs.length > 1 ? { maxWidth: `calc((50% - 6px) * ${k})`, maxHeight: `${32 * k}px` } : undefined;
  };
  return (
    <span className={`cv-card-school${srcs.length > 1 ? ' is-split' : ''}${word ? ' has-word' : ''}`}>
      {srcs.length ? srcs.map((src, i) => <img key={src} src={src} alt={word ? '' : alt} loading="lazy" style={style(i)} />) : <span>{alt}</span>}
      {word && <span className="cv-card-school-word">{word}</span>}
    </span>
  );
}

// Company bio inside an Industry Day speaker's bio: logo on a plate, what the company does, and its site.
function Company({ c }) {
  return (
    <div className="cv-detail-block cv-detail-company">
      <h4>About {c.name}</h4>
      <div className="cv-detail-company-row">
        <span className={`cv-detail-company-logo${c.mark ? ' is-mark' : ''}`}>
          <img src={img(c.logo)} alt={c.name} loading="lazy" />
        </span>
        <div>
          <p>{linkify(c.blurb)}</p>
          {c.url && (
            <a className="cv-detail-company-link" href={c.url} target="_blank" rel="noreferrer">
              {c.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

// A speaker's bio, as shown in the pop-up opened from their card.
function Bio({ s }) {
  return (
    <div className="cv-detail">
      <p className="cv-kicker">{s.affiliation}</p>
      <h3 id="cv-dialog-title">{s.name}</h3>
      <p className="cv-detail-role">{s.role}</p>
      {s.lab && <p className="cv-detail-lab">{linkPhrases(s.lab, s.links)}</p>}
      {siteLinks(s).length > 0 && (
        <p className="cv-detail-sites">
          {siteLinks(s).map((u, i) => (
            <span key={u}>
              {i > 0 && ' · '}
              <a href={u} target="_blank" rel="noreferrer">{siteLabel(u)}</a>
            </span>
          ))}
        </p>
      )}
      {companyOf(s)?.blurb && <Company c={companyOf(s)} />}
      {s.upcoming && (
        <div className="cv-detail-block">
          <h4>Upcoming</h4>
          <p>{s.upcoming}</p>
        </div>
      )}
      {s.previously && (
        <div className="cv-detail-block">
          <h4>Previously</h4>
          <ul>{s.previously.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      )}
      {(s.interests || s.interestsTbc) && (
        <div className="cv-detail-block">
          <h4>Research interests</h4>
          {s.interests ? <ul>{s.interests.map((p) => <li key={p}>{p}</li>)}</ul> : <p>TBC</p>}
        </div>
      )}
      {s.publications && (
        <div className="cv-detail-block">
          <h4>Selected publications</h4>
          <ul>
            {s.publications.map(([t, a]) => (
              <li key={t}>
                {t} <span className="cv-dim">({a})</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// The page's one pop-up. view is { talk, autoplay } for a talk (its recording, abstract and a way to its
// speakers) or { bio: <speaker id> } for a speaker's bio. The "About ..." links swap the talk for the bio in place.
function Dialog({ view, onClose, onBio }) {
  const ref = useRef(null);
  useEffect(() => {
    if (view && !ref.current.open) ref.current.showModal();
  }, [view]);
  const talk = view?.talk;
  const sp = view?.bio ? bySpeaker(view.bio) : null;

  return (
    <dialog
      ref={ref}
      className={`cv-dialog${talk?.video ? ' has-video' : ''}`}
      aria-labelledby="cv-dialog-title"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
    >
      {view && (
        <div className="cv-dialog-inner">
          <button type="button" className="cv-dialog-close" aria-label="Close" onClick={() => ref.current.close()} />
          {talk && (
            <>
              <p className="cv-kicker">{talk.dateLong}</p>
              <h3 id="cv-dialog-title">{talk.title}</h3>
              <p className="cv-dialog-who">
                {talk.who} <span>· {talk.from}</span>
              </p>
              {talk.video && <Player key={talk.video} talk={talk} autoplay={view.autoplay} />}
              {talk.abstract && <p className="cv-dialog-abstract">{linkify(talk.abstract)}</p>}
              <p className="cv-dialog-links">
                {talk.speakerList.map((s) => (
                  <button key={s.id} type="button" className="cv-dialog-link" onClick={() => onBio(s.id)}>
                    About {s.short}
                  </button>
                ))}
              </p>
            </>
          )}
          {sp && (
            <div className="cv-dialog-bio">
              {face(sp) && <img src={face(sp)} alt="" loading="lazy" />}
              <Bio s={sp} />
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}

// Everyone who spoke: the academic roster, then Industry Day. Academic speakers who moved to Industry Day
// (industry.speakers[].ref) appear once, in their Industry Day form.
const PEOPLE = [...speakers.filter((s) => !industryById[s.id]), ...industryRoster];

export default function Canvas() {
  // ?talk=<speaker id> opens that speaker's talk on load, so a talk can be linked to directly.
  const [view, setView] = useState(() => {
    const id = new URLSearchParams(window.location.search).get('talk');
    const talk = id && WATCH_DAYS.flatMap((d) => d.talks).find((t) => !t.kind && t.speakerList.some((s) => s.id === id));
    return talk ? { talk } : null;
  });

  return (
    <div className="cv">
      <section className="cv-hero" id="top" style={{ backgroundImage: `url(${img('keyart.jpg')})` }}>
        <header className="cv-nav">
          <a href="#top" className="cv-bar cv-bar-dark">{series.code}</a>
          <nav aria-label="Sections">
            <a href="#about" className="cv-bar">About</a>
            <a href="#reading" className="cv-bar">Reading</a>
            <a href="#speakers" className="cv-bar">Speakers</a>
            <a href="#watch" className="cv-bar">Recordings</a>
          </nav>
        </header>

        <div className="cv-hero-body">
          <div>
            <h1>
              <span className="cv-mark cv-mark-dark">Human x Artificial Intelligence</span>
            </h1>
            <p className="cv-hero-tag">
              <span className="cv-mark">{series.tagline}</span>
            </p>
            <p className="cv-hero-meta">
              <span className="cv-mark cv-mark-dark">{series.datesShort}</span>{' '}
              <span className="cv-mark cv-mark-dark">{series.format} · {series.location}</span>{' '}
              <span className="cv-mark">+ {industry.title} · {industry.date || 'date TBC'}</span>
            </p>
          </div>
          <img className="cv-lse" src={img('lse.png')} alt="LSE" />
        </div>
      </section>

      <About />

      <section className="cv-wrap cv-reading" id="reading">
        <div className="cv-reading-grid">
          <div className="cv-reading-head">
            <p className="cv-kicker">{reading.kicker}</p>
            <h2 className="cv-h2">{reading.title}</h2>
            <p className="cv-reading-authors">{reading.authors}</p>
          </div>
          <a className="cv-reading-cover" href={`${import.meta.env.BASE_URL}${reading.file}`} target="_blank" rel="noreferrer">
            <img src={img(reading.cover)} alt={`First page of ${reading.title}`} loading="lazy" />
          </a>
          <div className="cv-reading-body">
            {reading.blurb.map((p) => <p key={p.slice(0, 40)} className="cv-reading-blurb">{p}</p>)}
            <p className="cv-reading-meta">{reading.meta}</p>
            <a className="cv-register-btn" href={`${import.meta.env.BASE_URL}${reading.file}`} target="_blank" rel="noreferrer">
              Read the note (PDF)
            </a>
          </div>
        </div>
      </section>

      {/* a wall of faces; a face opens that speaker's bio */}
      <section className="cv-dark" id="speakers">
        <div className="cv-wrap">
          <h2 className="cv-h2">Speakers</h2>
          <div className="cv-cards">
            {PEOPLE.map((s) => (
              <button key={s.id} type="button" className="cv-card" aria-haspopup="dialog" onClick={() => setView({ bio: s.id })}>
                <span className="cv-card-photo">
                  {face(s) ? (
                    <img src={face(s)} alt="" loading="lazy" />
                  ) : (
                    <span className="cv-card-blank" aria-hidden="true">{initials(s.name)}</span>
                  )}
                  <span className="cv-card-name">{s.name}</span>
                </span>
                {industryById[s.id] ? (
                  <LogoPlate srcs={(s.logos || []).map(img)} scales={s.logoScale} alt={s.company} word={s.logoWord} />
                ) : (
                  <LogoPlate srcs={logos(s)} alt={s.affiliation} />
                )}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* a card opens the talk and starts its recording: the click that opened it is the click to play */}
      <Watch days={WATCH_DAYS} playlist={series.playlist} onOpen={(talk) => setView({ talk, autoplay: true })} />

      <footer className="cv-wrap cv-footer">
        <div className="cv-footer-host">
          <img src={img('lse.png')} alt="LSE" />
          <p>
            Hosted by the{' '}
            <a href={series.hostUrl} target="_blank" rel="noreferrer">{series.host}</a>
            <br />
            {series.institution}
            <br />
            <a href="https://socialscience.ai/">socialscience.ai</a>
          </p>
        </div>
        <p className="cv-footer-org">
          Organised by
          <a href="https://socius.org" target="_blank" rel="noreferrer">
            <img src={img('logos/socius_labs.png')} alt="socius labs" />
          </a>
        </p>
      </footer>

      <Dialog view={view} onClose={() => setView(null)} onBio={(id) => setView({ bio: id })} />
    </div>
  );
}
